---
name: issue-umsetzen
description: Setzt ein GitHub-Issue dieses Repos vollständig um, von Branch über Plan, Code, Tests und Review bis zum Pull Request. Aufruf mit der Issue-Nummer, z. B. /issue-umsetzen 9. Auch verwenden, wenn der Nutzer sagt „setz Issue 9 um“.
argument-hint: <issue-nummer>
---

# Issue umsetzen

Issue-Nummer: $ARGUMENTS

Ist keine Nummer angegeben, frag danach und tu sonst nichts.

Du arbeitest bis zum Pull Request durch, ohne auf eine Freigabe des Plans zu warten. Halte nur an und frag Nikolas, wenn

- eine Abhängigkeit des Issues noch offen ist und die Umsetzung darauf aufbaut,
- Anforderungen sich widersprechen oder so unklar sind, dass das Ergebnis davon abhängt,
- ein manueller Schritt nötig ist (Konto, Zugangsdaten, Einstellungen in Vercel, Supabase oder GitHub),
- die Prüfungen nach drei Korrekturrunden noch rot sind.

Gemergt wird nie. Nicht auf `main` pushen, nicht force-pushen, keine `.env`-Dateien lesen.

Temporäre Dateien (Plan-Kommentar, PR-Text) legst du außerhalb des Repos an, im Scratchpad bzw. im Temp-Ordner, damit sie nicht versehentlich committet werden.

## 1. Ausgangslage prüfen

- `git status`: Gibt es uncommittete Änderungen, halte an und frag.
- `git switch main && git pull --ff-only`
- `gh issue view <nr> --json number,title,body,labels,milestone,state`
- Ist das Issue geschlossen, halte an.
- Für jedes Issue unter „Abhängigkeit“: `gh issue view <abh> --json state`. Ist eines offen, prüf, ob die Umsetzung wirklich darauf aufbaut; wenn ja, halte an und frag.

## 2. Branch anlegen

`git switch -c feature/<nr>-<kurzbeschreibung>`, bei Label `bug` `fix/<nr>-<kurzbeschreibung>`. Kurzbeschreibung: zwei bis vier Wörter, klein, mit Bindestrichen, ohne Umlaute (z. B. `feature/9-produktfilter`).

## 3. Plan

- Rufe den Subagenten `planer` mit der Issue-Nummer auf.
- Enthält der Plan offene Fragen: Beantworte sie selbst mit dem vorgeschlagenen Weg, wenn er vernünftig und rückgängig zu machen ist. Sonst halte an und frag.
- Schreibe den Plan gekürzt als Kommentar ins Issue (`gh issue comment <nr> --body-file <datei>`), Überschrift „Umsetzungsplan“. So bleibt nachvollziehbar, wie das Issue umgesetzt wurde.

## 4. Umsetzen

- Arbeite den Plan Schritt für Schritt ab und halte dich an `CLAUDE.md`.
- Schreibe die Tests mit: Unit-Tests für Logik, End-to-End-Tests für Abläufe, jeweils auch ohne JavaScript.
- Committe in kleinen, sinnvollen Schritten mit deutscher Nachricht im Imperativ.

## 5. Prüfen

- Rufe den Subagenten `tester` auf.
- Ist etwas rot: Ursache beheben, committen, `tester` erneut aufrufen. Höchstens drei Runden; danach anhalten und den Stand melden.
- Tests nie abschwächen oder überspringen, nur damit sie grün werden.

## 6. Review

- Rufe den Subagenten `reviewer` mit der Issue-Nummer auf.
- Behebe alle Befunde unter „Muss“. Hast du dabei Code geändert, rufe `tester` erneut auf.
- „Sollte“-Befunde behebst du, wenn es wenig Aufwand ist; den Rest nennst du im Pull Request.
- Höchstens zwei Review-Runden.

## 7. Pull Request

- `git push -u origin <branch>`
- Titel: Titel des Issues ohne „[Story] “ bzw. „[Bug] “.
- Text nach `.github/pull_request_template.md`:
  - **Was ändert sich?** zwei bis fünf Sätze.
  - `Closes #<nr>`
  - **Akzeptanzkriterien** aus dem Issue, abgehakt; nicht erfüllte mit Begründung.
  - **Prüfungen** mit dem tatsächlichen Ergebnis des letzten `tester`-Laufs.
  - **Hinweise:** offene „Sollte“-Befunde, manuelle Schritte für Nikolas, Entscheidungen, die du ohne Rückfrage getroffen hast.
- `gh pr create --base main --head <branch> --title "<titel>" --body-file <datei>`

## 8. Abschluss

Melde kurz: Link zum Pull Request, was umgesetzt ist, welche Entscheidungen du selbst getroffen hast, was offen ist und was Nikolas in der Vercel-Vorschau ansehen sollte.
