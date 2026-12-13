// Hilfsfunktionen für das gemeinsame Seitenlayout.

export const SHOP_NAME = 'Prototyp-Shop';

export const FOOTER_HINWEIS = 'Prototyp für eine Studienarbeit, keine echten Bestellungen';

/**
 * Baut den Text für das <title>-Element: „Seitentitel – Shopname“.
 * Ohne Seitentitel (z. B. Startseite) nur der Shopname.
 * @param {string} [titel]
 * @returns {string}
 */
export function seitenTitel(titel) {
  const bereinigt = typeof titel === 'string' ? titel.trim() : '';
  return bereinigt ? `${bereinigt} – ${SHOP_NAME}` : SHOP_NAME;
}

/**
 * Text für den Warenkorb-Link im Header, z. B. „Warenkorb (2 Artikel)“.
 * Ungültige Werte zählen als 0.
 * @param {number} anzahl
 * @returns {string}
 */
export function warenkorbLinkText(anzahl) {
  const n = Number.isInteger(anzahl) && anzahl > 0 ? anzahl : 0;
  return `Warenkorb (${n} Artikel)`;
}

/**
 * Bereinigt einen Pfad für Vergleich und Anzeige: ohne abschließenden Schrägstrich
 * (außer bei „/“) und URL-dekodiert, z. B. „/produkt/sch%C3%BCh/“ → „/produkt/schüh“.
 * @param {string} pfad
 * @returns {string}
 */
export function bereinigterPfad(pfad) {
  let ergebnis = String(pfad ?? '').replace(/\/+$/, '') || '/';
  try {
    ergebnis = decodeURIComponent(ergebnis);
  } catch {
    // ungültige Kodierung: Pfad unverändert anzeigen
  }
  return ergebnis;
}
