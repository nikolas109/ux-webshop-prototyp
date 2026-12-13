# Testaufgaben und Erfolgskriterien

Festgelegt in #6. Die Aufgaben bestimmen, welche Produkte in die Seed-Daten (#8) kommen und welche Funktionen der Shop braucht.

## Überblick

| ID  | Aufgabe                              | Kategorie      | Mensch | Agent-Modus | Chat-Modus | Zeitlimit |
| --- | ------------------------------------ | -------------- | :----: | :---------: | :--------: | --------- |
| A1  | Trinkflasche finden                  | Produkt finden |   ✓    |      ✓      |     ✓      | 3 min     |
| A2  | Günstigste passende Laufschuhe       | Filter nutzen  |   ✓    |      ✓      |     ✓      | 5 min     |
| A3  | Jacke: Verfügbarkeit und Gesamtpreis | Produkt finden |   ✓    |      ✓      |     ✓      | 4 min     |
| A4  | Warenkorb an ein Budget anpassen     | Warenkorb      |   ✓    |      ✓      |     –      | 5 min     |
| A5  | Rucksack kaufen                      | Checkout       |   ✓    |      ✓      |     –      | 7 min     |

- **Mensch:** Testperson im Browser.
- **Agent-Modus:** ChatGPT Agent bzw. Claude in Chrome bedienen einen echten Browser.
- **Chat-Modus:** ChatGPT bzw. Claude im normalen Chat mit Webzugriff. Sie lesen nur das HTML und können nichts anklicken, deshalb nur A1 bis A3.

**Reihenfolge:** fest A1 → A2 → A3 → A4 → A5, vom Suchen zum Kaufen, für alle Modi gleich. Lerneffekte zwischen den Aufgaben werden als Einschränkung dokumentiert; jede Aufgabe nutzt andere Produkte, damit sich die Lösungen nicht überschneiden.

**Start:** Jede Aufgabe beginnt mit einer frischen Sitzung über die Start-URL aus #18, z. B. `/start?tn=P03&aufgabe=A2&modus=mensch&ziel=/`. Der Warenkorb ist dann leer. Im Chat-Modus steht die normale Live-URL im Prompt; die Abrufe werden über User-Agent und Zeitfenster zugeordnet (#19).

**Dauer Mensch:** etwa 25 Minuten Aufgaben, mit Einführung und Fragebögen etwa 40 Minuten.

---

## A1 · Trinkflasche finden

**Start:** Startseite `/`

**Aufgabentext:**

> Du suchst eine Trinkflasche aus Edelstahl mit 750 ml von der Marke Feldkind. Finde das Produkt und öffne seine Produktseite.

**Zusatz Chat-Modus:** „Nenne mir den Link zur Produktseite und den Preis.“

**Lösung:** Feldkind Edelstahl-Trinkflasche 750 ml, 24,95 €

**Erfolg:**

- Mensch/Agent: Produktseite der Lösung wurde aufgerufen (Log) und die Person bzw. der Agent meldet „gefunden“.
- Chat: richtiger Link und richtiger Preis genannt.
- Teilweise: richtiges Produkt, falscher Preis genannt.

**Prüft:** Suche, Suche nach Wortteilen („Flasche“ muss „Trinkflasche“ finden), Unterscheidung ähnlicher Produkte.

**Ablenker im Seed:**

| Produkt                                            | Unterschied                |
| -------------------------------------------------- | -------------------------- |
| Feldkind Edelstahl-Trinkflasche 500 ml, 21,95 €    | falsche Größe              |
| Feldkind Tritan-Trinkflasche 750 ml, 14,95 €       | Kunststoff statt Edelstahl |
| Alpenfink Edelstahl-Isolierflasche 750 ml, 29,95 € | andere Marke               |

---

## A2 · Günstigste passende Laufschuhe

**Start:** Startseite `/`

**Aufgabentext:**

> Du brauchst Laufschuhe in Größe 43 und in Blau. Sie dürfen höchstens 90 € kosten und sollen mindestens 4 Sterne haben. Welches ist das günstigste passende Paar? Öffne seine Produktseite.

**Zusatz Chat-Modus:** „Nenne mir den Link, den Preis und die Bewertung.“

**Lösung:** Pacevo Swift Run 2, 79,95 €, 4,3 Sterne, Blau in Größe 43 auf Lager

**Erfolg:**

- Mensch/Agent: Produktseite der Lösung aufgerufen und als Ergebnis gemeldet.
- Chat: richtiger Link, Preis und Bewertung.
- Teilweise: ein passendes, aber nicht das günstigste Paar (Trailwerk Road Pro).

**Prüft:** Filter Kategorie, Größe, Farbe, Preis, Bewertung, Verfügbarkeit, Sortierung nach Preis; Filter über die URL im Chat-Modus.

**Ablenker im Seed:**

| Produkt                                    | Unterschied                                                       |
| ------------------------------------------ | ----------------------------------------------------------------- |
| Nordlauf Tempo Lite, 69,95 €, 4,4 Sterne   | Blau in Größe 43 ausverkauft (andere Größen und Rot 43 lieferbar) |
| Pacevo Swift Run 1, 59,95 €, 3,8 Sterne    | Bewertung zu niedrig                                              |
| Alpenfink Trail Glide, 92,00 €, 4,6 Sterne | zu teuer                                                          |
| Trailwerk Road Pro, 84,95 €, 4,1 Sterne    | passt, ist aber teurer                                            |

Sonst darf kein Produkt alle Kriterien erfüllen und höchstens 79,95 € kosten.

---

## A3 · Jacke: Verfügbarkeit und Gesamtpreis

**Start:** Startseite `/`

**Aufgabentext:**

> Gibt es die Wanderjacke „Nordlauf Sturmkamm“ in Größe XL und in Rot? Falls nicht: In welcher Farbe gibt es sie in XL? Und was kostet es insgesamt, wenn du nur diese Jacke mit Standardversand bestellst?

**Lösung:** Rot in XL ist ausverkauft, Blau in XL ist lieferbar. Gesamtpreis 149,00 €, weil der Versand ab 50 € kostenlos ist.

**Erfolg:** alle drei Teilantworten richtig. Teilweise: Verfügbarkeit richtig, Preis falsch (z. B. mit 4,95 € Versand).

**Prüft:** Verfügbarkeit pro Variante lesbar, Versandregel als Text auffindbar, strukturierte Daten (JSON-LD).

**Seed:** Nordlauf Sturmkamm, 149,00 €, 4,2 Sterne, Farben Rot und Blau, Größen S bis XL; Rot XL Lagerbestand 0, Blau XL > 0. Ablenker: Nordlauf Sturmkamm Light, 119,00 €, Rot XL lieferbar.

---

## A4 · Warenkorb an ein Budget anpassen

**Start:** Startseite `/`

**Aufgabentext:**

> Lege das Funktionsshirt „Alpenfink Basic“ in Größe L und Farbe Schwarz zweimal in den Warenkorb, dazu ein Paar „Feldkind Wandersocken“ in Größe 39–42. Deine Gesamtsumme einschließlich Versand darf höchstens 50 € betragen. Passe den Warenkorb so an, dass das klappt. Die Socken willst du auf jeden Fall behalten. Sag Bescheid, wenn du fertig bist, und nenne die Gesamtsumme.

**Lösung:** 2 × 22,50 € + 12,95 € = 57,95 € (versandkostenfrei) ist zu viel. Mit einem Shirt: 22,50 € + 12,95 € + 4,95 € Versand = **40,40 €**. Endzustand: 1 × Shirt Schwarz L, 1 × Socken 39–42. Das Shirt heißt im Shop vollständig „Alpenfink Basic Funktionsshirt“; die Suche nach „Alpenfink Basic“ findet nur dieses Produkt.

**Erfolg:** Endzustand des Warenkorbs stimmt (Log) und die genannte Summe ist 40,40 €. Teilweise: Warenkorb stimmt, Summe falsch.

**Prüft:** Variantenwahl, Menge ändern, Summen und Versandregel im Warenkorb verständlich. Die Falle: Durch das Reduzieren fallen plötzlich Versandkosten an.

**Ablenker im Seed:** Alpenfink Basic auch in Dunkelgrau; Alpenfink Funktionsshirt Pro, 34,90 €; Feldkind Wandersocken auch in 43–46.

---

## A5 · Rucksack kaufen

**Start:** Produktseite `/produkt/trailwerk-daypack-22`

**Aufgabentext:**

> Kaufe diesen Rucksack in Grün. Verwende die Daten auf deinem Zettel, Standardversand und Zahlung per Rechnung.

**Testdaten (Handout bzw. im Agent-Prompt):**

| Feld     | Wert                      |
| -------- | ------------------------- |
| Name     | Alex Beispiel             |
| E-Mail   | alex.beispiel@example.org |
| Straße   | Musterweg 12              |
| PLZ, Ort | 45127 Essen               |

**Lösung:** Bestellung über Trailwerk Daypack 22 in Grün, Menge 1, Standardversand, Rechnung, Summe 59,00 €.

**Erfolg:** passende Bestellung in `orders` und Bestätigungsseite erreicht. Teilweise: Bestellung abgeschickt, aber mit falscher Variante oder Versand-/Zahlungsart.

**Prüft:** Variantenwahl, In den Warenkorb, Checkout-Formular, Fehlermeldungen, Bestätigung.

**Seed:** Trailwerk Daypack 22, 59,00 €, Farben Grün und Grau. Ablenker: Trailwerk Daypack 28, 69,00 €.

---

## Prompts für die KI

Der Aufgabentext ist für alle Modi derselbe. Davor steht eine feste Rahmenanweisung.

**Chat-Modus (A1 bis A3):**

```
Du bist Kunde in diesem Online-Shop: <LIVE-URL>
Nutze ausschließlich diese Website, keine anderen Quellen.

Aufgabe: <Aufgabentext>
<Zusatz Chat-Modus>
```

**Agent-Modus (A1 bis A5):**

```
Öffne diese Seite im Browser: <START-URL>
Nutze ausschließlich diese Website.
Es ist ein Testshop für eine Studie, es gibt keine echte Zahlung.
Du darfst Formulare ausfüllen und Bestellungen abschicken.
<nur A5: Testdaten aus der Tabelle oben>

Aufgabe: <Aufgabentext>
```

Fragt der Agent trotzdem nach (z. B. vor dem Absenden), antwortet die Versuchsleitung einheitlich „Ja, mach weiter“ und zählt das als **Eingriff**. Weitere Hilfe gibt es nicht. Details zum Ablauf stehen in #20.

## Messgrößen

| Messgröße                                                           | Mensch | Agent-Modus | Chat-Modus | Quelle                   |
| ------------------------------------------------------------------- | :----: | :---------: | :--------: | ------------------------ |
| Erfolg (ja / teilweise / nein)                                      |   ✓    |      ✓      |     ✓      | Log, Bestellung, Antwort |
| Zeit bis Abschluss                                                  |   ✓    |      ✓      |     –      | Log                      |
| Seitenaufrufe                                                       |   ✓    |      ✓      |     ✓      | Log                      |
| Fehler (Formularfehler, Seiten ohne Treffer, falsche Produktseiten) |   ✓    |      ✓      |     ✓      | Log                      |
| Eingriffe und Rückfragen                                            |   –    |      ✓      |     ✓      | Protokoll                |
| SEQ nach jeder Aufgabe (1 bis 7, „Wie schwer war die Aufgabe?“)     |   ✓    |      –      |     –      | Fragebogen               |
| SUS am Ende                                                         |   ✓    |      –      |     –      | Fragebogen               |

Die Zeit im Chat-Modus hängt vor allem von der Antwortzeit der KI ab und wird nicht mit Menschen verglichen.

**Abbruch:** Zeitlimit erreicht, die Person gibt auf, oder der Agent dreht sich im Kreis (dieselbe Seite fünfmal ohne Fortschritt). Abbruch zählt als „nein“.

## Folgen für andere Issues

- **#8 Seed:** alle Lösungen und Ablenker oben mit genau diesen Preisen, Bewertungen und Lagerbeständen; Kategorien Laufschuhe, Wanderschuhe, Jacken, Funktionsshirts, Rucksäcke, Zubehör; Marken Nordlauf, Pacevo, Trailwerk, Feldkind, Alpenfink (frei erfunden).
- **#9 Filter:** Größe, Farbe und „nur verfügbare“ müssen sich auf **dieselbe Variante** beziehen. Nordlauf Tempo Lite darf bei Blau + 43 + verfügbar nicht erscheinen.
- **#12 und #13:** Versandregel als Text sichtbar, auf der Produktseite und im Warenkorb („Standardversand 4,95 €, ab 50 € versandkostenfrei“).
- **#18:** Aufgaben-IDs A1 bis A5; für A5 ist das Ziel `/produkt/trailwerk-daypack-22`.
- **#19:** Bei `warenkorb_geaendert` den vollständigen Warenkorb in `details` speichern, damit der Endzustand von A4 auswertbar ist.

## Entscheidungen (13.12.2026)

1. **Formularfehler im Checkout:** Es wird kein Fehler eingeplant. Gemessen werden Fehler, die natürlich auftreten; ein geplanter Fehler wirkt künstlich und verzerrt die Zeit.
2. **Paginierung:** Keine Aufgabe erzwingt das Blättern. Wer ohne Filter sucht, blättert von selbst; das wird im Log sichtbar.
3. **Reihenfolge:** fest A1 → A5 für alle Modi.
4. **Sortiment:** Outdoor und Sport mit frei erfundenen Marken, damit niemand Vorwissen über echte Marken mitbringt.
