# UX-Webshop-Prototyp

Webshop-Prototyp für eine FOM-Projektarbeit. Ziel ist eine UI und UX, die für **Menschen und KI als Nutzer** gut funktioniert. Getestet wird mit Menschen sowie mit ChatGPT und Claude: im normalen Chat (die KI liest nur das HTML und führt kein JavaScript aus) und im Agent-Modus (die KI bedient einen echten Browser).

Der Shop bleibt bewusst klein: Startseite mit Suche, Produktliste mit Filtern, Detailseite mit Varianten, Warenkorb, Checkout ohne echte Zahlung.

Die Aufgaben stehen als Issues in `nikolas109/ux-webshop-prototyp`, gesammelt im Meilenstein „Testbereit“ (fällig 04.01.2027). Die Akzeptanzkriterien im Issue sind verbindlich.

## Stack

- Astro im Server-Modus (`output: 'server'`) mit Vercel-Adapter, Funktionsregion `fra1`
- Supabase (Postgres, Region Frankfurt), Zugriff nur serverseitig über `src/lib/db.js`
- Hosting auf Vercel (Hobby); jeder Pull Request bekommt eine Vorschau-URL
- Tests: Vitest (Unit), Playwright mit axe (End-to-End und Barrierefreiheit)

Bis #7 umgesetzt ist, gibt es noch keinen Anwendungscode.

## Befehle

| Befehl                            | Zweck                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`                     | lokaler Entwicklungsserver                                                     |
| `npm run build`                   | Produktions-Build                                                              |
| `npm run lint` / `npm run format` | ESLint / Prettier                                                              |
| `npm run test`                    | Unit-Tests                                                                     |
| `npm run test:e2e`                | Playwright: Abläufe mit und ohne JavaScript, axe-Prüfung                       |
| `npm run check:ki`                | Seiten ohne JavaScript abrufen und prüfen, dass die Kerninhalte im HTML stehen |

Die Skripte entstehen in #7. Fehlt eines, nicht improvisieren, sondern im Pull Request erwähnen.

## Regeln für UI und UX (Mensch und KI)

Diese Regeln gelten für jede Seite und jede Änderung:

1. **Alles funktioniert ohne JavaScript.** Inhalte kommen fertig als HTML vom Server. Suche und Filter sind Formulare mit `method="get"`, Aktionen (Warenkorb, Checkout) Formulare mit `method="post"`. JavaScript ist nur Verbesserung.
2. **Zustand steht in der URL**, wo es sinnvoll ist (Suche, Filter, Sortierung, Seite, Variante). Feste Parameter: `q`, `kategorie`, `marke`, `groesse`, `farbe`, `preis_min`, `preis_max` (in Euro), `bewertung_min`, `verfuegbar`, `sort`, `seite`. Neue Parameter nach demselben Muster benennen und im README dokumentieren.
3. **Semantisches HTML:** Landmarks, genau eine `h1` pro Seite, echte `<button>` und `<a>`, jedes Feld mit sichtbarem `<label>`, Gruppen mit `fieldset`/`legend`, Bilder mit `alt`.
4. **Eindeutige Namen:** Buttons und Links sind ohne Umgebung verständlich („Laufschuh X, Größe 42 entfernen“ statt „Entfernen“).
5. **Rückmeldungen bleiben stehen:** keine Toasts, die verschwinden. Bestätigungen und Fehler stehen als Text auf der Seite; Formularfehler am Feld (`aria-invalid`, `aria-describedby`) und als Zusammenfassung oben.
6. **Keine Muster, an denen Agenten scheitern:** kein Infinite Scroll, keine Slider für Werte, keine Menüs nur per Hover, keine Inhalte nur in Bildern, keine Modals für Kernabläufe.
7. **Korrekte HTTP-Status:** 404 für Unbekanntes, 503 wenn die Datenbank nicht erreichbar ist.
8. **Strukturierte Daten** (JSON-LD `Product`) werden serverseitig ins HTML geschrieben.
9. Texte auf Deutsch. Preise intern in Cent, Anzeige mit `Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })`.

## Daten und Sicherheit

- Zugangsdaten nur aus Umgebungsvariablen (`SUPABASE_URL`, `SUPABASE_ANON_KEY`), nur serverseitig, nie mit `PUBLIC_`-Präfix.
- `.env`-Dateien nicht lesen und nie committen; die Vorlage ist `.env.example`.
- Den Service-Role-Key von Supabase nie verwenden.
- Row Level Security an allen Tabellen; Rechte so knapp wie möglich und per `GRANT` ausdrücklich vergeben.
- Keine personenbezogenen Daten speichern oder loggen (keine Namen, Adressen, E-Mails, IP-Adressen).
- Schema-Änderungen nur als SQL-Migration unter `supabase/`.
- Bestellungen verändern keine Produktdaten und keine Lagerbestände.

## Git-Workflow

- `main` ist geschützt. Pro Issue ein Branch vom aktuellen `main`: `feature/<nr>-kurzbeschreibung`, bei Bugs `fix/<nr>-kurzbeschreibung`.
- Kleine Commits, Nachricht auf Deutsch im Imperativ („Filter nach Preis ergänzen“).
- Pull Request gegen `main` mit `Closes #<nr>`, ausgefüllt nach der PR-Vorlage.
- **Nie mergen, nie auf `main` pushen, nie force-pushen.** Gemergt wird von Nikolas.
- Für git, npm und gh das Bash-Werkzeug verwenden.

## Definition of Done

Ein Issue ist bereit für den Pull Request, wenn

- alle Akzeptanzkriterien erfüllt sind oder Abweichungen im Pull Request begründet werden,
- `lint`, `build`, `test`, `test:e2e` und `check:ki` grün sind,
- neue Funktionen Tests haben, Abläufe auch ohne JavaScript,
- die Regeln oben eingehalten sind,
- README und Doku angepasst sind, wenn sich Befehle, Parameter oder Einrichtung ändern.

## Agenten

- `/issue-umsetzen <nr>`: kompletter Ablauf von Issue bis Pull Request (`.claude/skills/issue-umsetzen/SKILL.md`)
- Subagenten in `.claude/agents/`: `planer` (Umsetzungsplan, nur lesen), `tester` (führt alle Prüfungen aus), `reviewer` (Abgleich mit Akzeptanzkriterien und Regeln, nur lesen)
