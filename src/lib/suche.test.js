import { describe, expect, it } from 'vitest';
import { passtZuSuche, suchFilter, suchWoerter } from './suche.js';

describe('suchWoerter', () => {
  it('zerlegt den Suchbegriff an Leerzeichen', () => {
    expect(suchWoerter('  Feldkind   Trinkflasche 750 ml ')).toEqual([
      'Feldkind',
      'Trinkflasche',
      '750',
      'ml',
    ]);
  });

  it('liefert für leere oder fehlende Suchbegriffe keine Wörter', () => {
    expect(suchWoerter('')).toEqual([]);
    expect(suchWoerter('   ')).toEqual([]);
    expect(suchWoerter(undefined)).toEqual([]);
    expect(suchWoerter(null)).toEqual([]);
    expect(suchWoerter(['Schuh'])).toEqual([]);
  });

  it('entfernt Platzhalter und Zeichen mit Sonderbedeutung in PostgREST', () => {
    expect(suchWoerter('Schuh%_*')).toEqual(['Schuh']);
    expect(suchWoerter('a,b(c)"d\\e:f')).toEqual(['abcdef']);
    expect(suchWoerter('name.ilike.*x*,marke.eq.y')).toEqual(['name.ilike.xmarke.eq.y']);
  });

  it('behält Umlaute, Bindestriche, Ziffern und Zeichen aus Produktnamen', () => {
    expect(suchWoerter('Gipfelstürmer Edelstahl-Trinkflasche 55+10 S/M m²')).toEqual([
      'Gipfelstürmer',
      'Edelstahl-Trinkflasche',
      '55+10',
      'S/M',
      'm²',
    ]);
  });

  it('ignoriert Wörter ohne Buchstaben oder Ziffern und doppelte Wörter', () => {
    expect(suchWoerter('Schuh - schuh SCHUH ...')).toEqual(['Schuh']);
  });

  it('begrenzt Anzahl und Länge der Wörter', () => {
    expect(suchWoerter('a b c d e f g h i j')).toHaveLength(8);
    expect(suchWoerter('x'.repeat(200))[0]).toHaveLength(50);
  });
});

describe('suchFilter', () => {
  it('sucht das Wort als Wortteil in Name, Beschreibung und Marke', () => {
    expect(suchFilter('Schuh')).toBe(
      'name.ilike."*Schuh*",beschreibung.ilike."*Schuh*",marke.ilike."*Schuh*"',
    );
  });
});

describe('passtZuSuche', () => {
  const laufschuh = {
    name: 'Pacevo Swift Run 2',
    beschreibung: 'Leichter Laufschuh für tägliche Runden.',
    marke: 'Pacevo',
  };

  it('findet Wortteile ohne Beachtung der Groß- und Kleinschreibung', () => {
    expect(passtZuSuche(laufschuh, ['schuh'])).toBe(true);
    expect(passtZuSuche(laufschuh, ['LAUFSCHUH'])).toBe(true);
    expect(passtZuSuche(laufschuh, ['TÄGLICH'])).toBe(true);
  });

  it('verlangt, dass jedes Wort in einer der Spalten vorkommt', () => {
    expect(passtZuSuche(laufschuh, ['pacevo', 'laufschuh'])).toBe(true);
    expect(passtZuSuche(laufschuh, ['pacevo', 'jacke'])).toBe(false);
  });

  it('passt ohne Wörter auf jedes Produkt', () => {
    expect(passtZuSuche(laufschuh, [])).toBe(true);
  });
});
