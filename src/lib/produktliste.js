// Produktliste (#9): URL-Parameter lesen, Abfrage-Argumente bauen, Links für aktive Filter.
//
// Alle Funktionen sind rein (ohne Datenbank), damit sie sich mit Vitest prüfen lassen.
// Die Abfrage selbst läuft in der Datenbankfunktion public.produkte_filtern
// (supabase/migrations/20261215000000_produkte_filtern.sql).
//
// Ungültige Parameter werden still ignoriert: /produkte?preis_max=abc zeigt alle Produkte,
// statt einen Fehler zu melden.

import { bewertungZahl, preisText } from './format.js';
import { FARBEN, GROESSEN, KATEGORIEN, MARKEN, kategorieName } from './kategorien.js';
import { suchWoerter } from './suche.js';

export const SEITENGROESSE = 24;
const MAX_SEITE = 10_000;
const MAX_PREIS_EURO = 100_000;

/** Sortierungen mit Wert für den Parameter „sort“. Relevanz gibt es nur mit Suchbegriff. */
export const SORTIERUNGEN = Object.freeze([
  { wert: 'relevanz', name: 'Relevanz', nurMitSuche: true },
  { wert: 'neuheit', name: 'Neueste zuerst' },
  { wert: 'preis_aufsteigend', name: 'Preis aufsteigend' },
  { wert: 'preis_absteigend', name: 'Preis absteigend' },
  { wert: 'bewertung', name: 'Beste Bewertung' },
]);

/** Auswahl für die Mindestbewertung im Formular. */
export const BEWERTUNG_STUFEN = Object.freeze([4, 3, 2, 1]);

/**
 * Vereinheitlicht eine Eingabe für den Vergleich: klein, Umlaute ausgeschrieben,
 * Gedankenstriche als Bindestrich. „Weiß“, „weiss“ und „WEISS“ ergeben „weiss“.
 * @param {string} text
 * @returns {string}
 */
export function vereinheitlicht(text) {
  return text
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase('de-DE')
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .replace(/[‐-―−]/g, '-');
}

/**
 * Wert eines Filters in der URL: Farbe und Marke klein ohne Umlaute („weiss“, „pacevo“),
 * Größe wie angezeigt mit Bindestrich („XL“, „39-42“).
 */
export const urlWert = {
  /** @param {string} farbe */
  farbe: (farbe) => vereinheitlicht(farbe),
  /** @param {string} marke */
  marke: (marke) => vereinheitlicht(marke),
  /** @param {string} groesse */
  groesse: (groesse) => groesse.replace(/[‐-―−]/g, '-'),
};

/**
 * Sucht den gespeicherten Wert zu einer Eingabe aus der URL.
 * @param {readonly string[]} liste gespeicherte Werte, z. B. FARBEN
 * @param {string | null} eingabe
 * @returns {string | null}
 */
function finde(liste, eingabe) {
  if (!eingabe) return null;
  const gesucht = vereinheitlicht(eingabe);
  return liste.find((wert) => vereinheitlicht(wert) === gesucht) ?? null;
}

/**
 * Euro-Betrag aus der URL in Cent, z. B. „79,95“ oder „79.95“ → 7995, „80“ → 8000.
 * @param {string | null} text
 * @returns {number | null}
 */
export function euroInCent(text) {
  const wert = text?.trim().replace(',', '.') ?? '';
  if (!/^\d+(\.\d{1,2})?$/.test(wert)) return null;
  const euro = Number(wert);
  if (!Number.isFinite(euro) || euro > MAX_PREIS_EURO) return null;
  return Math.round(euro * 100);
}

/**
 * Cent als Euro-Wert für die URL und das Zahlenfeld, z. B. 8000 → „80“, 7995 → „79.95“.
 * @param {number} cent
 * @returns {string}
 */
export function centAlsEuro(cent) {
  return cent % 100 === 0 ? String(cent / 100) : (cent / 100).toFixed(2);
}

/**
 * Mindestbewertung aus der URL: Zahl über 0 bis 5 mit höchstens einer Nachkommastelle.
 * @param {string | null} text
 * @returns {number | null}
 */
function leseBewertung(text) {
  const wert = text?.trim().replace(',', '.') ?? '';
  if (!/^\d(\.\d)?$/.test(wert)) return null;
  const zahl = Number(wert);
  return zahl > 0 && zahl <= 5 ? zahl : null;
}

/**
 * Seitennummer aus der URL: ganze Zahl ab 1, sonst 1.
 * @param {string | null} text
 * @returns {number}
 */
function leseSeite(text) {
  const wert = text?.trim() ?? '';
  if (!/^\d{1,6}$/.test(wert)) return 1;
  const zahl = Number(wert);
  return zahl >= 1 && zahl <= MAX_SEITE ? zahl : 1;
}

/**
 * Standardsortierung: mit Suchbegriff Relevanz, sonst Neuheit.
 * @param {string[]} woerter
 */
export function standardSortierung(woerter) {
  return woerter.length > 0 ? 'relevanz' : 'neuheit';
}

/**
 * @typedef {Object} Filter
 * @property {string} q Suchbegriff wie eingegeben (gekürzt um Leerzeichen am Rand)
 * @property {string[]} woerter Suchwörter für die Abfrage
 * @property {string | null} kategorie Schlüssel, z. B. „laufschuhe“
 * @property {string | null} marke gespeicherter Wert, z. B. „Pacevo“
 * @property {string | null} groesse gespeicherter Wert, z. B. „43“ oder „39–42“
 * @property {string | null} farbe gespeicherter Wert, z. B. „Blau“
 * @property {number | null} preisMinCent
 * @property {number | null} preisMaxCent
 * @property {number | null} bewertungMin
 * @property {boolean} verfuegbar
 * @property {string} sort wirksame Sortierung
 * @property {number} seite
 */

/**
 * Liest alle Parameter der Produktliste. Ungültige Werte fallen weg.
 * @param {URLSearchParams} params
 * @returns {Filter}
 */
export function leseFilter(params) {
  const q = (params.get('q') ?? '').trim();
  const woerter = suchWoerter(q);
  const kategorieEingabe = vereinheitlicht(params.get('kategorie') ?? '');
  const kategorie =
    KATEGORIEN.find(
      (k) => k.schluessel === kategorieEingabe || vereinheitlicht(k.name) === kategorieEingabe,
    )?.schluessel ?? '';

  const sortWert = params.get('sort')?.trim().toLowerCase() ?? '';
  const sortierung = SORTIERUNGEN.find((s) => s.wert === sortWert);
  const sortGueltig = sortierung && (!sortierung.nurMitSuche || woerter.length > 0);

  return {
    q: woerter.length > 0 ? q : '',
    woerter,
    kategorie: kategorie || null,
    marke: finde(MARKEN, params.get('marke')),
    groesse: finde(GROESSEN, params.get('groesse')),
    farbe: finde(FARBEN, params.get('farbe')),
    preisMinCent: euroInCent(params.get('preis_min')),
    preisMaxCent: euroInCent(params.get('preis_max')),
    bewertungMin: leseBewertung(params.get('bewertung_min')),
    verfuegbar: ['1', 'true', 'ja', 'on'].includes(
      params.get('verfuegbar')?.trim().toLowerCase() ?? '',
    ),
    sort: sortGueltig ? sortWert : standardSortierung(woerter),
    seite: leseSeite(params.get('seite')),
  };
}

/**
 * Argumente für supabase-js: db().rpc('produkte_filtern', rpcParameter(filter)).
 * @param {Filter} filter
 * @param {number} [seitengroesse]
 */
export function rpcParameter(filter, seitengroesse = SEITENGROESSE) {
  return {
    p_woerter: filter.woerter,
    p_kategorie: filter.kategorie,
    p_marke: filter.marke,
    p_groesse: filter.groesse,
    p_farbe: filter.farbe,
    p_preis_min_cent: filter.preisMinCent,
    p_preis_max_cent: filter.preisMaxCent,
    p_bewertung_min: filter.bewertungMin,
    p_verfuegbar: filter.verfuegbar,
    p_sort: filter.sort,
    p_limit: seitengroesse,
    p_offset: (filter.seite - 1) * seitengroesse,
  };
}

/**
 * URL der Produktliste zu einem Filter, immer ohne „seite“ (Änderungen beginnen auf Seite 1).
 * Die Sortierung steht nur drin, wenn sie nicht der Standard ist.
 * @param {Filter} filter
 * @returns {string} z. B. „/produkte?kategorie=laufschuhe&farbe=blau“
 */
export function listenUrl(filter) {
  const params = new URLSearchParams();
  if (filter.q) params.set('q', filter.q);
  if (filter.kategorie) params.set('kategorie', filter.kategorie);
  if (filter.marke) params.set('marke', urlWert.marke(filter.marke));
  if (filter.groesse) params.set('groesse', urlWert.groesse(filter.groesse));
  if (filter.farbe) params.set('farbe', urlWert.farbe(filter.farbe));
  if (filter.preisMinCent !== null) params.set('preis_min', centAlsEuro(filter.preisMinCent));
  if (filter.preisMaxCent !== null) params.set('preis_max', centAlsEuro(filter.preisMaxCent));
  if (filter.bewertungMin !== null) params.set('bewertung_min', String(filter.bewertungMin));
  if (filter.verfuegbar) params.set('verfuegbar', '1');

  const woerter = filter.q ? filter.woerter : [];
  const sortierung = SORTIERUNGEN.find((s) => s.wert === filter.sort);
  const sortGueltig = sortierung && (!sortierung.nurMitSuche || woerter.length > 0);
  if (sortGueltig && filter.sort !== standardSortierung(woerter)) params.set('sort', filter.sort);

  const query = params.toString();
  return query ? `/produkte?${query}` : '/produkte';
}

/**
 * Aktive Filter mit Text und Link, der genau diesen Filter entfernt.
 * @param {Filter} filter
 * @returns {{ text: string, href: string }[]}
 */
export function aktiveFilter(filter) {
  /** @type {{ text: string, href: string }[]} */
  const liste = [];
  /** @param {string} text @param {Partial<Filter>} ohne */
  const neu = (text, ohne) => liste.push({ text, href: listenUrl({ ...filter, ...ohne }) });

  if (filter.q) neu(`Suchbegriff: „${filter.q}“`, { q: '', woerter: [] });
  if (filter.kategorie) {
    neu(`Kategorie: ${kategorieName(filter.kategorie)}`, { kategorie: null });
  }
  if (filter.marke) neu(`Marke: ${filter.marke}`, { marke: null });
  if (filter.groesse) neu(`Größe: ${filter.groesse}`, { groesse: null });
  if (filter.farbe) neu(`Farbe: ${filter.farbe}`, { farbe: null });
  if (filter.preisMinCent !== null) {
    neu(`Preis ab ${preisText(filter.preisMinCent)}`, { preisMinCent: null });
  }
  if (filter.preisMaxCent !== null) {
    neu(`Preis bis ${preisText(filter.preisMaxCent)}`, { preisMaxCent: null });
  }
  if (filter.bewertungMin !== null) {
    neu(`Mindestens ${sterneText(filter.bewertungMin)}`, { bewertungMin: null });
  }
  if (filter.verfuegbar) neu('Nur verfügbare Produkte', { verfuegbar: false });
  return liste;
}

/**
 * URL ohne alle Filter. Suchbegriff und Sortierung bleiben erhalten.
 * @param {Filter} filter
 * @returns {string}
 */
export function zuruecksetzenUrl(filter) {
  return listenUrl({
    ...filter,
    kategorie: null,
    marke: null,
    groesse: null,
    farbe: null,
    preisMinCent: null,
    preisMaxCent: null,
    bewertungMin: null,
    verfuegbar: false,
  });
}

/**
 * Gibt an, ob außer dem Suchbegriff ein Filter gesetzt ist.
 * @param {Filter} filter
 */
export function hatFilter(filter) {
  return aktiveFilter({ ...filter, q: '', woerter: [] }).length > 0;
}

/**
 * Mindestbewertung als Text, z. B. 4 → „4 Sterne“, 4.5 → „4,5 Sterne“, 1 → „1 Stern“.
 * @param {number} bewertung
 */
export function sterneText(bewertung) {
  const zahl = Number.isInteger(bewertung) ? String(bewertung) : bewertungZahl(bewertung);
  return bewertung === 1 ? '1 Stern' : `${zahl} Sterne`;
}

/**
 * Trefferzahl als Text, z. B. „1 Produkt“, „37 Produkte“.
 * @param {number} anzahl
 */
export function trefferText(anzahl) {
  return anzahl === 1 ? '1 Produkt' : `${anzahl.toLocaleString('de-DE')} Produkte`;
}

/**
 * Welche Treffer die aktuelle Seite zeigt, z. B. „Angezeigt: Produkte 1–24 von 90 (Seite 1 von 4)“.
 * @param {number} treffer alle Treffer
 * @param {number} seite aktuelle Seite
 * @param {number} anzahl Produkte auf dieser Seite
 * @param {number} [seitengroesse]
 * @returns {string} leer, wenn alle Treffer auf eine Seite passen oder die Seite leer ist
 */
export function bereichText(treffer, seite, anzahl, seitengroesse = SEITENGROESSE) {
  if (anzahl === 0 || treffer <= seitengroesse) return '';
  const von = (seite - 1) * seitengroesse + 1;
  const seiten = Math.ceil(treffer / seitengroesse);
  return `Angezeigt: Produkte ${von}–${von + anzahl - 1} von ${treffer} (Seite ${seite} von ${seiten})`;
}

/** Optionen für die Auswahlfelder im Filterformular. */
export const OPTIONEN = Object.freeze({
  kategorie: KATEGORIEN.map((k) => ({ wert: k.schluessel, name: k.name })),
  marke: MARKEN.map((m) => ({ wert: urlWert.marke(m), name: m })),
  groesse: GROESSEN.map((g) => ({ wert: urlWert.groesse(g), name: g })),
  farbe: FARBEN.map((f) => ({ wert: urlWert.farbe(f), name: f })),
});
