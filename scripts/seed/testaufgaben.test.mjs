// Prüft, dass die Seed-Daten die Testaufgaben aus docs/testaufgaben.md genau abbilden
// und jede Aufgabe eine eindeutige Lösung hat.

import { describe, expect, it } from 'vitest';
import { passtZuSuche, suchWoerter } from '../../src/lib/suche.js';
import { PRODUKTE } from '../../supabase/seed/produkte.mjs';

const VERSAND_CENT = 495;
const VERSANDFREI_AB_CENT = 5000;

function produkt(name) {
  const treffer = PRODUKTE.filter((p) => p.name === name);
  expect(treffer, name).toHaveLength(1);
  return treffer[0];
}

function variante(p, farbe, groesse) {
  const treffer = p.varianten.filter((v) => v.farbe === farbe && v.groesse === groesse);
  expect(treffer, `${p.name} ${farbe} ${groesse}`).toHaveLength(1);
  return treffer[0];
}

function suche(q) {
  return PRODUKTE.filter((p) => passtZuSuche(p, suchWoerter(q))).map((p) => p.name);
}

function gesamtCent(warenwertCent) {
  return warenwertCent + (warenwertCent >= VERSANDFREI_AB_CENT ? 0 : VERSAND_CENT);
}

describe('A1 · Trinkflasche finden', () => {
  it('enthält die Lösung mit 24,95 € in Zubehör', () => {
    const p = produkt('Feldkind Edelstahl-Trinkflasche 750 ml');
    expect(p.preis_cent).toBe(2495);
    expect(p.kategorie).toBe('zubehoer');
    expect(p.varianten.some((v) => v.lagerbestand > 0)).toBe(true);
  });

  it('enthält die drei Ablenker mit den festgelegten Preisen', () => {
    expect(produkt('Feldkind Edelstahl-Trinkflasche 500 ml').preis_cent).toBe(2195);
    expect(produkt('Feldkind Tritan-Trinkflasche 750 ml').preis_cent).toBe(1495);
    expect(produkt('Alpenfink Edelstahl-Isolierflasche 750 ml').preis_cent).toBe(2995);
  });

  it('findet mit „Flasche“ die Trinkflaschen (Wortteil)', () => {
    const treffer = suche('Flasche');
    expect(treffer).toContain('Feldkind Edelstahl-Trinkflasche 750 ml');
    expect(treffer).toContain('Feldkind Tritan-Trinkflasche 750 ml');
  });

  it('findet mit allen Merkmalen genau die Lösung', () => {
    expect(suche('Feldkind Edelstahl 750')).toEqual(['Feldkind Edelstahl-Trinkflasche 750 ml']);
  });
});

describe('A2 · Günstigste passende Laufschuhe', () => {
  // Größe, Farbe und Verfügbarkeit beziehen sich auf dieselbe Variante (#9).
  const passend = PRODUKTE.filter(
    (p) =>
      p.kategorie === 'laufschuhe' &&
      p.preis_cent <= 9000 &&
      p.bewertung >= 4.0 &&
      p.varianten.some((v) => v.farbe === 'Blau' && v.groesse === '43' && v.lagerbestand > 0),
  ).sort((a, b) => a.preis_cent - b.preis_cent);

  it('liefert genau Swift Run 2 vor Road Pro', () => {
    expect(passend.map((p) => p.name)).toEqual(['Pacevo Swift Run 2', 'Trailwerk Road Pro']);
  });

  it('hat die Lösung mit 79,95 € und 4,3 Sternen, Blau 43 auf Lager', () => {
    const p = produkt('Pacevo Swift Run 2');
    expect(p.preis_cent).toBe(7995);
    expect(p.bewertung).toBe(4.3);
    expect(variante(p, 'Blau', '43').lagerbestand).toBeGreaterThan(0);
  });

  it('hat Tempo Lite mit Blau 43 ausverkauft, aber Rot 43 und andere blaue Größen lieferbar', () => {
    const p = produkt('Nordlauf Tempo Lite');
    expect(p.preis_cent).toBe(6995);
    expect(p.bewertung).toBe(4.4);
    expect(variante(p, 'Blau', '43').lagerbestand).toBe(0);
    expect(variante(p, 'Rot', '43').lagerbestand).toBeGreaterThan(0);
    expect(variante(p, 'Blau', '42').lagerbestand).toBeGreaterThan(0);
    expect(variante(p, 'Blau', '44').lagerbestand).toBeGreaterThan(0);
  });

  it('hat die übrigen Ablenker mit den festgelegten Werten und Blau 43 auf Lager', () => {
    const erwartet = [
      ['Pacevo Swift Run 1', 5995, 3.8],
      ['Alpenfink Trail Glide', 9200, 4.6],
      ['Trailwerk Road Pro', 8495, 4.1],
    ];
    for (const [name, preis, bewertung] of erwartet) {
      const p = produkt(name);
      expect(p.preis_cent, name).toBe(preis);
      expect(p.bewertung, name).toBe(bewertung);
      expect(variante(p, 'Blau', '43').lagerbestand, name).toBeGreaterThan(0);
    }
  });

  it('findet ohne Verfügbarkeitsfilter Tempo Lite als günstigsten (die Falle)', () => {
    const ohneVerfuegbarkeit = PRODUKTE.filter(
      (p) =>
        p.kategorie === 'laufschuhe' &&
        p.preis_cent <= 9000 &&
        p.bewertung >= 4.0 &&
        p.varianten.some((v) => v.farbe === 'Blau' && v.groesse === '43'),
    ).sort((a, b) => a.preis_cent - b.preis_cent);
    expect(ohneVerfuegbarkeit[0].name).toBe('Nordlauf Tempo Lite');
  });
});

describe('A3 · Jacke: Verfügbarkeit und Gesamtpreis', () => {
  it('hat Sturmkamm mit 149,00 €, 4,2 Sternen, Rot und Blau in S bis XL', () => {
    const p = produkt('Nordlauf Sturmkamm');
    expect(p.kategorie).toBe('jacken');
    expect(p.preis_cent).toBe(14900);
    expect(p.bewertung).toBe(4.2);
    expect(new Set(p.varianten.map((v) => v.farbe))).toEqual(new Set(['Rot', 'Blau']));
    expect(new Set(p.varianten.map((v) => v.groesse))).toEqual(new Set(['S', 'M', 'L', 'XL']));
    expect(p.beschreibung).toContain('Wanderjacke');
  });

  it('hat Rot XL ausverkauft und Blau XL lieferbar', () => {
    const p = produkt('Nordlauf Sturmkamm');
    expect(variante(p, 'Rot', 'XL').lagerbestand).toBe(0);
    expect(variante(p, 'Blau', 'XL').lagerbestand).toBeGreaterThan(0);
  });

  it('kostet mit Standardversand insgesamt 149,00 € (versandkostenfrei ab 50 €)', () => {
    expect(gesamtCent(produkt('Nordlauf Sturmkamm').preis_cent)).toBe(14900);
  });

  it('hat den Ablenker Sturmkamm Light mit 119,00 € und Rot XL lieferbar', () => {
    const p = produkt('Nordlauf Sturmkamm Light');
    expect(p.preis_cent).toBe(11900);
    expect(variante(p, 'Rot', 'XL').lagerbestand).toBeGreaterThan(0);
  });

  it('findet mit „Nordlauf Sturmkamm“ genau die beiden Sturmkamm-Jacken', () => {
    expect(suche('Nordlauf Sturmkamm')).toEqual(['Nordlauf Sturmkamm', 'Nordlauf Sturmkamm Light']);
  });
});

describe('A4 · Warenkorb an ein Budget anpassen', () => {
  it('hat Alpenfink Basic mit 22,50 €, Schwarz L mindestens zweimal und Dunkelgrau als Ablenker', () => {
    const p = produkt('Alpenfink Basic Funktionsshirt');
    expect(p.kategorie).toBe('funktionsshirts');
    expect(p.preis_cent).toBe(2250);
    expect(variante(p, 'Schwarz', 'L').lagerbestand).toBeGreaterThanOrEqual(2);
    expect(p.varianten.some((v) => v.farbe === 'Dunkelgrau')).toBe(true);
  });

  it('findet mit „Alpenfink Basic“ genau dieses Shirt', () => {
    expect(suche('Alpenfink Basic')).toEqual(['Alpenfink Basic Funktionsshirt']);
  });

  it('hat den Ablenker Alpenfink Funktionsshirt Pro mit 34,90 €', () => {
    expect(produkt('Alpenfink Funktionsshirt Pro').preis_cent).toBe(3490);
  });

  it('hat Feldkind Wandersocken mit 12,95 € in 39–42 (lieferbar) und 43–46', () => {
    const p = produkt('Feldkind Wandersocken');
    expect(p.preis_cent).toBe(1295);
    expect(p.varianten.map((v) => v.groesse)).toEqual(['39–42', '43–46']);
    expect(variante(p, null, '39–42').lagerbestand).toBeGreaterThan(0);
  });

  it('ergibt 57,95 € mit zwei Shirts und 40,40 € mit einem Shirt', () => {
    const shirt = produkt('Alpenfink Basic Funktionsshirt').preis_cent;
    const socken = produkt('Feldkind Wandersocken').preis_cent;
    expect(gesamtCent(2 * shirt + socken)).toBe(5795);
    expect(gesamtCent(shirt + socken)).toBe(4040);
  });
});

describe('A5 · Rucksack kaufen', () => {
  it('hat Trailwerk Daypack 22 unter /produkt/trailwerk-daypack-22 mit 59,00 €', () => {
    const p = produkt('Trailwerk Daypack 22');
    expect(p.slug).toBe('trailwerk-daypack-22');
    expect(p.kategorie).toBe('rucksaecke');
    expect(p.preis_cent).toBe(5900);
    expect(gesamtCent(p.preis_cent)).toBe(5900);
  });

  it('hat Grün und Grau lieferbar, ohne Größenauswahl', () => {
    const p = produkt('Trailwerk Daypack 22');
    expect(p.varianten.map((v) => v.farbe)).toEqual(['Grün', 'Grau']);
    expect(variante(p, 'Grün', null).lagerbestand).toBeGreaterThan(0);
    expect(variante(p, 'Grau', null).lagerbestand).toBeGreaterThan(0);
  });

  it('hat den Ablenker Daypack 28 mit 69,00 €', () => {
    expect(produkt('Trailwerk Daypack 28').preis_cent).toBe(6900);
  });
});

describe('Testaufgaben allgemein', () => {
  it('markiert genau die Produkte aus docs/testaufgaben.md', () => {
    const markiert = PRODUKTE.filter((p) => p.testaufgabe).map((p) => p.name);
    expect(markiert.sort()).toEqual(
      [
        'Feldkind Edelstahl-Trinkflasche 750 ml',
        'Feldkind Edelstahl-Trinkflasche 500 ml',
        'Feldkind Tritan-Trinkflasche 750 ml',
        'Alpenfink Edelstahl-Isolierflasche 750 ml',
        'Pacevo Swift Run 2',
        'Nordlauf Tempo Lite',
        'Pacevo Swift Run 1',
        'Alpenfink Trail Glide',
        'Trailwerk Road Pro',
        'Nordlauf Sturmkamm',
        'Nordlauf Sturmkamm Light',
        'Alpenfink Basic Funktionsshirt',
        'Alpenfink Funktionsshirt Pro',
        'Feldkind Wandersocken',
        'Trailwerk Daypack 22',
        'Trailwerk Daypack 28',
      ].sort(),
    );
  });

  it('hebt keine Produkte der Testaufgaben auf der Startseite hervor', () => {
    for (const p of PRODUKTE.filter((p) => p.testaufgabe)) {
      expect(p.hervorgehoben, p.name).toBe(false);
    }
  });
});
