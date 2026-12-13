// Anzeigeformate für Preise und Bewertungen (de-DE).

const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const EINE_NACHKOMMASTELLE = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Preis in Cent als Text, z. B. 7995 → „79,95 €“ (mit geschütztem Leerzeichen vor €).
 * @param {number} cent
 * @returns {string}
 */
export function preisText(cent) {
  return EURO.format(cent / 100);
}

/**
 * Bewertung mit einer Nachkommastelle, z. B. 4 → „4,0“, 4.3 → „4,3“.
 * @param {number | string} bewertung
 * @returns {string}
 */
export function bewertungZahl(bewertung) {
  return EINE_NACHKOMMASTELLE.format(Number(bewertung));
}

/**
 * Bewertung als vollständiger Satzteil, z. B. „4,3 von 5 Sternen (186 Bewertungen)“.
 * @param {number | string} bewertung
 * @param {number} anzahl
 * @returns {string}
 */
export function bewertungText(bewertung, anzahl) {
  const bewertungen = anzahl === 1 ? '1 Bewertung' : `${anzahl} Bewertungen`;
  return `${bewertungZahl(bewertung)} von 5 Sternen (${bewertungen})`;
}
