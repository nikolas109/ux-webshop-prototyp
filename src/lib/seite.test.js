import { describe, expect, it } from 'vitest';
import { SHOP_NAME, seitenTitel, warenkorbLinkText } from './seite.js';

describe('seitenTitel', () => {
  it('hängt den Shopnamen an den Seitentitel an', () => {
    expect(seitenTitel('Warenkorb')).toBe(`Warenkorb – ${SHOP_NAME}`);
  });

  it('liefert ohne Seitentitel nur den Shopnamen', () => {
    expect(seitenTitel()).toBe(SHOP_NAME);
    expect(seitenTitel('')).toBe(SHOP_NAME);
    expect(seitenTitel('   ')).toBe(SHOP_NAME);
  });

  it('entfernt Leerzeichen am Rand', () => {
    expect(seitenTitel('  Kasse ')).toBe(`Kasse – ${SHOP_NAME}`);
  });
});

describe('warenkorbLinkText', () => {
  it('nennt die Anzahl der Artikel', () => {
    expect(warenkorbLinkText(0)).toBe('Warenkorb (0 Artikel)');
    expect(warenkorbLinkText(1)).toBe('Warenkorb (1 Artikel)');
    expect(warenkorbLinkText(12)).toBe('Warenkorb (12 Artikel)');
  });

  it('behandelt ungültige Werte als 0', () => {
    expect(warenkorbLinkText(-3)).toBe('Warenkorb (0 Artikel)');
    expect(warenkorbLinkText(1.5)).toBe('Warenkorb (0 Artikel)');
    expect(warenkorbLinkText(undefined)).toBe('Warenkorb (0 Artikel)');
    expect(warenkorbLinkText(Number.NaN)).toBe('Warenkorb (0 Artikel)');
  });
});
