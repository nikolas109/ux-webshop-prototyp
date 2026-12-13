import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FARBEN, GROESSEN, KATEGORIEN, MARKEN } from '../../src/lib/kategorien.js';
import {
  KLEIDERGROESSEN,
  PRODUKTE,
  SCHUHGROESSEN,
  slugify,
} from '../../supabase/seed/produkte.mjs';
import { seedSql, sqlWert } from './sql.mjs';

const KATEGORIE_SCHLUESSEL = KATEGORIEN.map((k) => k.schluessel);
const alleVarianten = PRODUKTE.flatMap((p) => p.varianten);

describe('Seed-Daten: Umfang', () => {
  it('enthält 80 bis 100 Produkte', () => {
    expect(PRODUKTE.length).toBeGreaterThanOrEqual(80);
    expect(PRODUKTE.length).toBeLessThanOrEqual(100);
  });

  it('nutzt genau die sechs Kategorien, jede mit mehreren Produkten', () => {
    expect(new Set(PRODUKTE.map((p) => p.kategorie))).toEqual(new Set(KATEGORIE_SCHLUESSEL));
    for (const kategorie of KATEGORIE_SCHLUESSEL) {
      expect(PRODUKTE.filter((p) => p.kategorie === kategorie).length).toBeGreaterThanOrEqual(10);
    }
  });

  it('nutzt genau die fünf erfundenen Marken, und der Name beginnt mit der Marke', () => {
    expect(new Set(PRODUKTE.map((p) => p.marke))).toEqual(new Set(MARKEN));
    for (const p of PRODUKTE) expect(p.name.startsWith(`${p.marke} `)).toBe(true);
  });

  it('hebt einige Produkte für die Startseite hervor', () => {
    const anzahl = PRODUKTE.filter((p) => p.hervorgehoben).length;
    expect(anzahl).toBeGreaterThanOrEqual(4);
    expect(anzahl).toBeLessThanOrEqual(12);
  });

  it('hat einige ganz ausverkaufte Produkte, damit der Filter „verfügbar“ etwas bewirkt', () => {
    const ausverkauft = PRODUKTE.filter((p) => p.varianten.every((v) => v.lagerbestand === 0));
    expect(ausverkauft.length).toBeGreaterThanOrEqual(2);
    expect(ausverkauft.length).toBeLessThanOrEqual(5);
  });
});

describe('Seed-Daten: Produkte', () => {
  it('hat eindeutige, URL-taugliche Slugs aus dem Namen', () => {
    const slugs = PRODUKTE.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const p of PRODUKTE) {
      expect(p.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(p.slug).toBe(slugify(p.name));
    }
  });

  it('hat Preise als ganze Cent-Beträge und plausible Bewertungen', () => {
    for (const p of PRODUKTE) {
      expect(Number.isInteger(p.preis_cent)).toBe(true);
      expect(p.preis_cent).toBeGreaterThan(0);
      expect(p.bewertung).toBeGreaterThanOrEqual(0);
      expect(p.bewertung).toBeLessThanOrEqual(5);
      expect(Math.round(p.bewertung * 10)).toBeCloseTo(p.bewertung * 10, 9);
      expect(Number.isInteger(p.anzahl_bewertungen)).toBe(true);
      expect(p.anzahl_bewertungen).toBeGreaterThan(0);
    }
  });

  it('hat je Produkt ein anderes created_at (Sortierung nach Neuheit)', () => {
    const zeiten = PRODUKTE.map((p) => p.created_at);
    expect(new Set(zeiten).size).toBe(zeiten.length);
    for (const zeit of zeiten) {
      expect(Number.isNaN(Date.parse(zeit))).toBe(false);
      expect(Date.parse(zeit)).toBeLessThan(Date.parse('2026-12-01T00:00:00Z'));
    }
  });

  it('verweist auf vorhandene Bilder und hat einen Alternativtext', () => {
    for (const p of PRODUKTE) {
      expect(p.bild_url).toMatch(/^\/bilder\/produkte\/[a-z]+\.svg$/);
      expect(existsSync(new URL(`../../public${p.bild_url}`, import.meta.url))).toBe(true);
      expect(p.bild_alt).toContain(p.name);
    }
  });

  it('beschreibt Produkte so, dass die Suche nach Wortteilen sie findet', () => {
    const stichwort = {
      laufschuhe: 'laufschuh',
      wanderschuhe: 'wanderschuh',
      jacken: 'jacke',
      funktionsshirts: 'shirt',
      rucksaecke: 'rucksack',
    };
    for (const p of PRODUKTE) {
      const wort = stichwort[p.kategorie];
      if (wort) expect(`${p.name} ${p.beschreibung}`.toLowerCase(), p.name).toContain(wort);
    }
  });
});

describe('Seed-Daten: Varianten', () => {
  it('gibt jedem Produkt mindestens eine Variante', () => {
    for (const p of PRODUKTE) expect(p.varianten.length, p.name).toBeGreaterThanOrEqual(1);
  });

  it('hat für Produkte ohne Auswahl genau eine Variante ohne Größe und Farbe', () => {
    for (const p of PRODUKTE) {
      const ohneAuswahl = p.varianten.filter((v) => v.groesse === null && v.farbe === null);
      if (ohneAuswahl.length > 0) expect(p.varianten, p.name).toHaveLength(1);
    }
    expect(PRODUKTE.some((p) => p.varianten.length === 1 && p.varianten[0].farbe === null)).toBe(
      true,
    );
  });

  it('hat je Produkt jede Kombination aus Größe und Farbe nur einmal', () => {
    for (const p of PRODUKTE) {
      const kombinationen = p.varianten.map((v) => `${v.farbe}|${v.groesse}`);
      expect(new Set(kombinationen).size, p.name).toBe(kombinationen.length);
    }
  });

  it('hat eindeutige SKUs und ganzzahlige Lagerbestände ab 0', () => {
    const skus = alleVarianten.map((v) => v.sku);
    expect(new Set(skus).size).toBe(skus.length);
    for (const v of alleVarianten) {
      expect(v.sku).toMatch(/^[A-Z0-9]+(-[A-Z0-9]+)*$/);
      expect(Number.isInteger(v.lagerbestand)).toBe(true);
      expect(v.lagerbestand).toBeGreaterThanOrEqual(0);
    }
  });

  it('hat Größen passend zur Kategorie', () => {
    const kleidung = ['XS', ...KLEIDERGROESSEN, 'XXL'];
    for (const p of PRODUKTE) {
      const groessen = p.varianten.map((v) => v.groesse);
      if (p.kategorie === 'laufschuhe' || p.kategorie === 'wanderschuhe') {
        for (const g of groessen) expect(SCHUHGROESSEN, p.name).toContain(g);
      }
      if (p.kategorie === 'jacken' || p.kategorie === 'funktionsshirts') {
        for (const g of groessen) expect(kleidung, p.name).toContain(g);
      }
    }
  });

  it('hat lieferbare Varianten mit mindestens 5 Stück', () => {
    for (const v of alleVarianten) {
      if (v.lagerbestand > 0) expect(v.lagerbestand, v.sku).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('seed.sql', () => {
  it('entspricht den Seed-Daten (sonst npm run db:seed-sql ausführen)', () => {
    const datei = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8');
    expect(datei.replaceAll('\r\n', '\n')).toBe(seedSql(PRODUKTE));
  });

  it('läuft in einer Transaktion und leert vorher beide Tabellen', () => {
    const sql = seedSql(PRODUKTE);
    expect(sql).toMatch(/^begin;$/m);
    expect(sql).toMatch(/^commit;$/m);
    expect(sql).toContain(
      'truncate table public.product_variants, public.products restart identity;',
    );
  });
});

describe('sqlWert', () => {
  it('verdoppelt einfache Anführungszeichen in Text', () => {
    expect(sqlWert("Bergsteiger's Wahl")).toBe("'Bergsteiger''s Wahl'");
  });

  it('schreibt null, Zahlen und Wahrheitswerte ohne Anführungszeichen', () => {
    expect(sqlWert(null)).toBe('null');
    expect(sqlWert(undefined)).toBe('null');
    expect(sqlWert(4.3)).toBe('4.3');
    expect(sqlWert(7995)).toBe('7995');
    expect(sqlWert(true)).toBe('true');
    expect(sqlWert(false)).toBe('false');
  });

  it('lehnt ungültige Werte ab', () => {
    expect(() => sqlWert(Number.NaN)).toThrow();
    expect(() => sqlWert({})).toThrow();
  });
});

describe('slugify', () => {
  it('schreibt Umlaute aus und ersetzt Sonderzeichen durch Bindestriche', () => {
    expect(slugify('Feldkind Edelstahl-Trinkflasche 750 ml')).toBe(
      'feldkind-edelstahl-trinkflasche-750-ml',
    );
    expect(slugify('Alpenfink Gipfelstürmer')).toBe('alpenfink-gipfelstuermer');
    expect(slugify('Alpenfink Trekking 55+10')).toBe('alpenfink-trekking-55-10');
    expect(slugify('Weiß')).toBe('weiss');
  });
});

describe('Seed-Daten und Filterlisten', () => {
  it('nutzt genau die Farben und Größen, die der Filter anbietet', () => {
    const farben = new Set(alleVarianten.map((v) => v.farbe).filter(Boolean));
    const groessen = new Set(alleVarianten.map((v) => v.groesse).filter(Boolean));
    expect(farben).toEqual(new Set(FARBEN));
    expect(groessen).toEqual(new Set(GROESSEN));
  });
});
