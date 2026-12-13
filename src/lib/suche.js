// Suche über Name, Beschreibung und Marke, die auch Wortteile findet („Schuh“ findet „Laufschuh“).
//
// Der Suchbegriff wird in Wörter zerlegt. Jedes Wort muss in mindestens einer der Spalten
// vorkommen (ilike '%wort%', Groß- und Kleinschreibung egal); alle Wörter müssen passen.
// In der Datenbank beschleunigen Trigramm-Indizes (pg_trgm) diese Abfrage.
//
// Verwendung mit supabase-js (#9):
//   let abfrage = db().from('products_mit_verfuegbarkeit').select('*');
//   for (const wort of suchWoerter(q)) abfrage = abfrage.or(suchFilter(wort));

export const SUCH_SPALTEN = Object.freeze(['name', 'beschreibung', 'marke']);

const MAX_WOERTER = 8;
const MAX_WORTLAENGE = 50;

/**
 * Zerlegt einen Suchbegriff in Wörter. Behält Buchstaben, Ziffern und - . + / & ';
 * alles andere (u. a. die Platzhalter % _ * und die PostgREST-Zeichen , ( ) " \) fällt weg.
 * Wörter ohne Buchstaben oder Ziffern zählen nicht.
 * Doppelte Wörter zählen einmal, höchstens 8 Wörter mit je höchstens 50 Zeichen.
 * @param {unknown} q
 * @returns {string[]}
 */
export function suchWoerter(q) {
  if (typeof q !== 'string') return [];
  const gesehen = new Set();
  const woerter = [];
  for (const roh of q.normalize('NFC').split(/\s+/)) {
    const wort = roh.replace(/[^\p{L}\p{N}\-.+/&']/gu, '').slice(0, MAX_WORTLAENGE);
    const schluessel = wort.toLocaleLowerCase('de-DE');
    // nur Satzzeichen (z. B. „-“) ist kein Suchwort
    if (!/[\p{L}\p{N}]/u.test(wort) || gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    woerter.push(wort);
    if (woerter.length === MAX_WOERTER) break;
  }
  return woerter;
}

/**
 * PostgREST-Filter für supabase-js `.or()`: das Wort in Name, Beschreibung oder Marke.
 * Erwartet ein Wort aus suchWoerter(), das keine Sonderzeichen mehr enthält.
 * @param {string} wort
 * @returns {string} z. B. `name.ilike."*Schuh*",beschreibung.ilike."*Schuh*",marke.ilike."*Schuh*"`
 */
export function suchFilter(wort) {
  return SUCH_SPALTEN.map((spalte) => `${spalte}.ilike."*${wort}*"`).join(',');
}

/**
 * Dieselbe Regel in JavaScript, z. B. für Tests mit den Seed-Daten: Jedes Wort steckt in
 * Name, Beschreibung oder Marke (ohne Beachtung der Groß- und Kleinschreibung).
 * @param {{ name: string, beschreibung: string, marke: string }} produkt
 * @param {string[]} woerter
 * @returns {boolean}
 */
export function passtZuSuche(produkt, woerter) {
  const texte = SUCH_SPALTEN.map((spalte) => String(produkt[spalte]).toLocaleLowerCase('de-DE'));
  return woerter.every((wort) => {
    const klein = wort.toLocaleLowerCase('de-DE');
    return texte.some((text) => text.includes(klein));
  });
}
