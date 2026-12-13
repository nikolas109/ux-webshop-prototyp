# UX-Webshop-Prototyp

Minimaler, statischer Webshop-Prototyp für die FOM-Projektarbeit
„Mensch vs. KI-Agent als Nutzer: Vergleichende Usability-Evaluation eines Webshop-Prototyps“.

Der Shop ist nur Werkzeug für die Evaluation und bleibt bewusst klein:
Produktliste mit Suche/Filter, Produktdetail, Warenkorb, Checkout (ohne echte Zahlung).

## Testaufgaben (geplant)

1. Produkt finden
2. Filter nutzen
3. Produkt in den Warenkorb legen
4. Checkout abschließen

## Arbeitsweise (Feature-Branch-Workflow)

- `main` ist geschützt: kein direkter Push, Änderungen nur per Pull Request.
- Jede Aufgabe ist ein Issue (User Story oder Bug) auf dem Project Board.
- Pro Issue ein Branch von `main`:
  - `feature/<issue-nr>-kurzbeschreibung`, z. B. `feature/12-produktfilter`
  - `fix/<issue-nr>-kurzbeschreibung` für Bugs
- Commits klein halten, Nachricht im Imperativ (z. B. „Filter nach Preis ergänzen“).
- Pull Request gegen `main` öffnen, im Text `Closes #<issue-nr>` schreiben, dann mergen (Squash).
- Branch wird nach dem Merge automatisch gelöscht.

```bash
git switch main && git pull
git switch -c feature/12-produktfilter
# ... arbeiten, committen ...
git push -u origin feature/12-produktfilter
# PR auf GitHub öffnen und mergen
```

## Board-Spalten

Backlog → To Do → In Progress → Done

## Automatisierung

- Neue Issues landen automatisch im Board (Workflow „Auto-add“ im Project).
- `.github/workflows/board-in-progress.yml` setzt Issues auf **In Progress**, sobald ein PR (auch Draft) mit `Closes #nr` geöffnet oder ein Issue zugewiesen wird.
  Benötigt das Repo-Secret `PROJECT_TOKEN` (Classic PAT mit den Scopes `project` und `repo`).
- **Done** setzen die eingebauten Board-Workflows beim Schließen des Issues bzw. Mergen des PRs.

## Entwicklung mit Claude Code

Das Repo enthält eine Agenten-Struktur für [Claude Code](https://claude.com/claude-code):

- `CLAUDE.md`: Projektwissen, Regeln für UI/UX (Mensch und KI), Git-Workflow, Definition of Done
- `.claude/agents/`: Subagenten `planer` (Umsetzungsplan), `tester` (Prüfungen) und `reviewer` (Abgleich mit Akzeptanzkriterien)
- `.claude/skills/issue-umsetzen/`: Ablauf von Issue bis Pull Request
- `.claude/settings.json`: erlaubte und verbotene Befehle, Hook zum Formatieren mit Prettier

Ein Issue umsetzen: in Claude Code `/issue-umsetzen 9` eingeben. Der Agent legt den Branch an, plant, setzt um, testet, lässt reviewen und öffnet den Pull Request.
Er mergt nie und pusht nie auf `main`; gemergt wird von Hand nach Blick in die Vercel-Vorschau.
