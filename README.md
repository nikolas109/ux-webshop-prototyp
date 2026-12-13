# UX-Webshop-Prototyp

Minimaler Webshop-Prototyp für die FOM-Projektarbeit
„Mensch vs. KI-Agent als Nutzer: Vergleichende Usability-Evaluation eines Webshop-Prototyps“.

Der Shop ist nur Werkzeug für die Evaluation und bleibt bewusst klein:
Produktliste mit Suche/Filter, Produktdetail, Warenkorb, Checkout (ohne echte Zahlung).

**Live:** _noch nicht verbunden, URL folgt nach dem ersten Vercel-Deployment_

## Stack

- [Astro](https://astro.build) im Server-Modus (`output: 'server'`): Jede Seite kommt fertig als HTML vom Server.
  ChatGPT und Claude führen im normalen Chat kein JavaScript aus und sehen so denselben Inhalt wie Menschen.
- Hosting auf [Vercel](https://vercel.com) (Hobby) mit `@astrojs/vercel`, Funktionsregion `fra1` (Frankfurt).
  Merge in `main` → Live-Deployment, jeder Pull Request bekommt eine Vorschau-URL.
- [Supabase](https://supabase.com) (Postgres, Region Frankfurt), Zugriff nur serverseitig über `src/lib/db.js`.
- Tests: [Vitest](https://vitest.dev) (Unit), [Playwright](https://playwright.dev) mit [axe](https://github.com/dequelabs/axe-core) (End-to-End, Barrierefreiheit).
- ESLint und Prettier.

## Lokal starten

Voraussetzung: Node.js 22.23.4 oder neuer (die GitHub Action nutzt Node 24).

```bash
npm ci
cp .env.example .env               # Werte eintragen (siehe unten)
npx playwright install chromium    # einmalig, für npm run test:e2e
npm run dev                        # http://localhost:4321
```

## Befehle

| Befehl                | Zweck                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `npm run dev`         | lokaler Entwicklungsserver auf Port 4321                                                            |
| `npm run build`       | Produktions-Build für Vercel                                                                        |
| `npm run lint`        | ESLint und Prettier-Prüfung                                                                         |
| `npm run format`      | alle Dateien mit Prettier formatieren                                                               |
| `npm run test`        | Unit-Tests (Vitest)                                                                                 |
| `npm run test:e2e`    | Playwright: Seiten und Abläufe einmal mit, einmal ohne JavaScript, axe-Prüfung                      |
| `npm run check:ki`    | Seiten ohne JavaScript abrufen und prüfen, dass die Kerninhalte im HTML stehen                      |
| `npm run db:seed-sql` | `supabase/seed.sql` aus `supabase/seed/produkte.mjs` neu erzeugen                                   |
| `npm run db:pruefen`  | eingerichtete Supabase-Datenbank mit dem Anon-Key prüfen (Daten, View, Suche, Produktliste, Rechte) |

`test:e2e` und `check:ki` starten selbst einen lokalen Server und beenden ihn wieder.
Beide brauchen die eingerichtete Datenbank mit dem festen Seed (die Produktliste liefert sonst 503).
`check:ki` prüft mit URL auch eine laufende Instanz, z. B. die Vercel-Vorschau:
`npm run check:ki -- https://…vercel.app`. Die geprüften Seiten stehen in `scripts/check-ki/seiten.mjs`.

## Umgebungsvariablen

Vorlage: `.env.example`. Die `.env` wird nie committet.

| Variable            | Zweck                                            |
| ------------------- | ------------------------------------------------ |
| `SUPABASE_URL`      | Projekt-URL von Supabase                         |
| `SUPABASE_ANON_KEY` | öffentlicher Anon-Key (Row Level Security aktiv) |

Beide nur serverseitig verwenden, nie mit `PUBLIC_`-Präfix, und nie den Service-Role-Key.
Auf Vercel unter Project Settings → Environment Variables eintragen, für die GitHub Action als Repository-Secrets.
Astro liest beide zur Laufzeit über `astro:env/server` (Schema in `astro.config.mjs`); fehlen sie,
wirft `db()` den Fehler `DatenbankNichtKonfiguriert`. Bei neuen Supabase-Projekten heißt der Anon-Key
„Publishable Key“ (`sb_publishable_…`); er kommt ebenfalls in `SUPABASE_ANON_KEY`.

## Datenbank einrichten

Schema und Seed liegen versioniert unter `supabase/`:

| Datei                                                     | Inhalt                                                               |
| --------------------------------------------------------- | -------------------------------------------------------------------- |
| `supabase/migrations/20261214000000_schema.sql`           | Tabellen, View, Indizes, Row Level Security, Rechte                  |
| `supabase/migrations/20261215000000_produkte_filtern.sql` | Funktion `produkte_filtern` für die Produktliste (#9)                |
| `supabase/seed/produkte.mjs`                              | Seed-Daten (Quelle), inkl. aller Produkte aus `docs/testaufgaben.md` |
| `supabase/seed.sql`                                       | daraus erzeugt mit `npm run db:seed-sql`, nicht von Hand ändern      |

Einrichtung (einmalig, ohne Supabase CLI):

1. Supabase-Projekt in der Region Frankfurt (`eu-central-1`) anlegen. Die Migration legt `pg_trgm` im Schema
   `extensions` an; ist die Erweiterung schon in einem anderen Schema aktiv (z. B. `public`), vorher dorthin verschieben
   (`alter extension pg_trgm set schema extensions`).
2. Im Dashboard unter SQL Editor zuerst die Migrationen in der Reihenfolge ihrer Zeitstempel, dann `supabase/seed.sql` ausführen.
   Der Seed leert beide Tabellen und spielt alles neu ein. Er kann erneut laufen, solange keine andere Tabelle
   auf Produkte oder Varianten verweist; sobald es Bestellungen gibt (#13/#14), nicht mehr ohne Prüfung ausführen.
3. `SUPABASE_URL` und `SUPABASE_ANON_KEY` (Project Settings → API) in die `.env`, in Vercel
   (Production und Preview) und als Actions-Secrets eintragen. Den Service-Role- bzw. Secret-Key nie verwenden.
4. `npm run db:pruefen` ausführen. Es liest nur mit dem Anon-Key und meldet „Alles in Ordnung.“

Rechte zusätzlich im SQL Editor prüfen (erwartet: `false`, `true`, `false`):

```sql
select has_table_privilege('anon', 'public.products', 'INSERT'),
       has_table_privilege('anon', 'public.products', 'SELECT'),
       has_table_privilege('authenticated', 'public.products', 'SELECT');
```

**Schema:** `products` (Preis in Cent, `kategorie` als Schlüssel wie `rucksaecke`, Anzeigename in
`src/lib/kategorien.js`), `product_variants` (Größe, Farbe, Lagerbestand, SKU; Produkte ohne Auswahl
haben genau eine Variante ohne Größe und Farbe) und die View `products_mit_verfuegbarkeit`
(Spalte `verfuegbar`: mindestens eine Variante hat Lagerbestand). Die Suche (`src/lib/suche.js`)
findet Wortteile in Name, Beschreibung und Marke per `ilike`, beschleunigt durch `pg_trgm`.

**Seed ändern:** `supabase/seed/produkte.mjs` anpassen, `npm run db:seed-sql` ausführen, beide Dateien
committen und `seed.sql` im SQL Editor erneut ausführen. Die Unit-Tests prüfen die Testaufgaben
(`scripts/seed/testaufgaben.test.mjs`) und spielen Migration und Seed in ein lokales Postgres (PGlite) ein.

**Produktliste:** `/produkte` ruft die Funktion `produkte_filtern` auf (per `rpc`, nur für `anon` freigegeben).
Sie filtert, sortiert und liefert eine Seite samt Trefferzahl in einer Abfrage. Größe, Farbe und „nur verfügbare“
gelten für dieselbe Variante; jede Sortierung endet mit `id`, damit beim Blättern nichts doppelt erscheint oder fehlt.
Meldet die API nach dem Einspielen `PGRST202` (Funktion nicht gefunden), im SQL Editor `notify pgrst, 'reload schema';` ausführen.

**Schema ändern:** nur als neue Datei unter `supabase/migrations/` mit Zeitstempel im Namen. Jede neue Migration
einmal im SQL Editor ausführen (vor dem Merge, damit Vorschau und CI sie schon nutzen). Neue Spalten in
`products` erscheinen erst in `products_mit_verfuegbarkeit`, wenn die Migration die View neu anlegt
(`create or replace view`), denn `p.*` wird beim Anlegen festgeschrieben.

**Pausieren:** Der kostenlose Tarif pausiert Projekte nach etwa einer Woche ohne Aktivität
(Warnmail kommt vorher). Über die Feiertage und vor jedem Testtermin im Dashboard prüfen
und `npm run db:pruefen` ausführen.

## Seiten und URL-Parameter

| URL                             | Seite                              |
| ------------------------------- | ---------------------------------- |
| `/`                             | Startseite                         |
| `/produkte`                     | Produktliste mit Suche und Filtern |
| `/produkt/[slug]`               | Produktdetail                      |
| `/warenkorb`                    | Warenkorb                          |
| `/kasse`                        | Checkout                           |
| `/bestaetigung/[bestellnummer]` | Bestellbestätigung                 |

Unbekannte Adressen liefern 404 mit eigener Fehlerseite.
Zustand steht in der URL. Feste Parameter: `q` (Suchbegriff), `kategorie`, `marke`, `groesse`, `farbe`,
`preis_min`, `preis_max` (in Euro), `bewertung_min`, `verfuegbar`, `sort`, `seite`.

Parameter der Produktliste `/produkte` (Logik in `src/lib/produktliste.js`). Ungültige oder unbekannte Werte
werden ignoriert, die Seite antwortet trotzdem mit 200. Groß- und Kleinschreibung sowie Umlaute spielen keine Rolle
(`farbe=Weiß` = `farbe=weiss`).

| Parameter       | Werte                                                                                                                        | Beispiel                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `q`             | Suchbegriff; jedes Wort muss in Name, Beschreibung oder Marke vorkommen                                                      | `q=Trinkflasche`         |
| `kategorie`     | `laufschuhe`, `wanderschuhe`, `jacken`, `funktionsshirts`, `rucksaecke`, `zubehoer`                                          | `kategorie=laufschuhe`   |
| `marke`         | `alpenfink`, `feldkind`, `nordlauf`, `pacevo`, `trailwerk`                                                                   | `marke=pacevo`           |
| `groesse`       | `39` bis `46`, `XS` bis `XXL`, `S/M`, `L/XL`, `39-42`, `43-46`                                                               | `groesse=43`             |
| `farbe`         | `blau`, `grau`, `dunkelgrau`, `schwarz`, `weiss`, `rot`, `gelb`, `gruen`, `oliv`, `braun`                                    | `farbe=blau`             |
| `preis_min`     | Euro, Komma oder Punkt, bis zwei Nachkommastellen                                                                            | `preis_min=20`           |
| `preis_max`     | wie `preis_min`                                                                                                              | `preis_max=79.95`        |
| `bewertung_min` | Sterne über 0 bis 5, eine Nachkommastelle                                                                                    | `bewertung_min=4`        |
| `verfuegbar`    | `1`: nur Produkte, bei denen die gewählte Größe und Farbe auf Lager ist                                                      | `verfuegbar=1`           |
| `sort`          | `relevanz` (nur mit `q`, dann Standard), `neuheit` (Standard ohne `q`), `preis_aufsteigend`, `preis_absteigend`, `bewertung` | `sort=preis_aufsteigend` |
| `seite`         | Seitennummer ab 1, 24 Produkte je Seite                                                                                      | `seite=2`                |

Beispiel (Testaufgabe A2): `/produkte?kategorie=laufschuhe&farbe=blau&groesse=43&verfuegbar=1&preis_max=90&bewertung_min=4&sort=preis_aufsteigend`

Alle Seiten tragen `<meta name="robots" content="noindex">`. Die `robots.txt` sperrt bewusst nichts,
damit ChatGPT und Claude die Seiten abrufen können.

## Testaufgaben

Die fünf Testaufgaben (A1 bis A5) mit Lösungen, Ablenkern und Messgrößen stehen in
[`docs/testaufgaben.md`](docs/testaufgaben.md). Die Seed-Daten bilden sie genau ab.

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
- `.github/workflows/ci.yml` führt bei jedem Pull Request `lint`, `build`, `test` und `check:ki` aus.
  Benötigt die Repo-Secrets `SUPABASE_URL` und `SUPABASE_ANON_KEY`.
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
