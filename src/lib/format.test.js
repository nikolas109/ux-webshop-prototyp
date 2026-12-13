import { describe, expect, it } from 'vitest';
import { bewertungText, bewertungZahl, preisText } from './format.js';

// Intl setzt zwischen Betrag und € ein geschütztes Leerzeichen.
const NBSP = ' ';

describe('preisText', () => {
  it('formatiert Cent als Euro im deutschen Format', () => {
    expect(preisText(7995)).toBe(`79,95${NBSP}€`);
    expect(preisText(9000)).toBe(`90,00${NBSP}€`);
    expect(preisText(123456)).toBe(`1.234,56${NBSP}€`);
  });
});

describe('bewertungZahl und bewertungText', () => {
  it('zeigen eine Nachkommastelle', () => {
    expect(bewertungZahl(4)).toBe('4,0');
    expect(bewertungZahl('4.3')).toBe('4,3');
  });

  it('nennen Sterne und Anzahl der Bewertungen', () => {
    expect(bewertungText(4.3, 186)).toBe('4,3 von 5 Sternen (186 Bewertungen)');
    expect(bewertungText(5, 1)).toBe('5,0 von 5 Sternen (1 Bewertung)');
  });
});
