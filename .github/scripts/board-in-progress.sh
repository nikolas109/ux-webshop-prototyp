#!/usr/bin/env bash
# Setzt Issues auf dem Project Board (Projects v2) auf den Status $STATUS_NAME.
set -euo pipefail

if [ -z "${GH_TOKEN:-}" ]; then
  echo "::error::Secret PROJECT_TOKEN fehlt (Classic PAT mit Scopes 'project' und 'repo')."
  exit 1
fi

owner="${REPO%/*}"; name="${REPO#*/}"

# 1) Betroffene Issues ermitteln
if [ -n "${PR_NUMBER:-}" ]; then
  issues=$(gh api graphql -f owner="$owner" -f name="$name" -F pr="$PR_NUMBER" -f query='
    query($owner:String!,$name:String!,$pr:Int!){
      repository(owner:$owner,name:$name){
        pullRequest(number:$pr){ closingIssuesReferences(first:20){ nodes{ id number state } } }
      }
    }' --jq '.data.repository.pullRequest.closingIssuesReferences.nodes[] | select(.state == "OPEN") | "\(.id) \(.number)"')
else
  issues=$(gh api "repos/$REPO/issues/$ISSUE_NUMBER" --jq '"\(.node_id) \(.number)"')
fi

if [ -z "$issues" ]; then
  echo "Keine offenen verknüpften Issues (\"Closes #nr\" fehlt oder Issue schon geschlossen). Nichts zu tun."
  exit 0
fi

# 2) Projekt, Status-Feld und Option finden
proj=$(gh api graphql -f login="$PROJECT_OWNER" -F number="$PROJECT_NUMBER" -f query='
  query($login:String!,$number:Int!){
    user(login:$login){ projectV2(number:$number){
      id
      field(name:"Status"){ ... on ProjectV2SingleSelectField { id options{ id name } } }
    } }
  }')
project_id=$(jq -r '.data.user.projectV2.id' <<<"$proj")
field_id=$(jq -r '.data.user.projectV2.field.id' <<<"$proj")
norm() { tr '[:upper:]' '[:lower:]' <<<"$1" | tr -d ' _-'; }
want=$(norm "$STATUS_NAME")
option_id=$(jq -r '.data.user.projectV2.field.options[] | "\(.id)\t\(.name)"' <<<"$proj" |
  while IFS=$'\t' read -r id n; do [ "$(norm "$n")" = "$want" ] && echo "$id" && break; done || true)
if [ -z "$option_id" ]; then
  echo "::error::Status-Option '$STATUS_NAME' nicht im Board gefunden."
  exit 1
fi

# 3) Jedes Issue aufs Board bringen (falls nötig) und Status setzen
while read -r issue_id number; do
  item_id=$(gh api graphql -f id="$issue_id" -f query='
    query($id:ID!){ node(id:$id){ ... on Issue { projectItems(first:50){ nodes{ id project{ id } } } } } }' \
    --jq ".data.node.projectItems.nodes[] | select(.project.id==\"$project_id\") | .id" | head -n1)
  if [ -z "$item_id" ]; then
    item_id=$(gh api graphql -f p="$project_id" -f c="$issue_id" -f query='
      mutation($p:ID!,$c:ID!){ addProjectV2ItemById(input:{projectId:$p,contentId:$c}){ item{ id } } }' \
      --jq '.data.addProjectV2ItemById.item.id')
  fi
  gh api graphql -f p="$project_id" -f i="$item_id" -f f="$field_id" -f o="$option_id" -f query='
    mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){
      updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){ projectV2Item{ id } }
    }' >/dev/null
  echo "Issue #$number -> $STATUS_NAME"
done <<<"$issues"
