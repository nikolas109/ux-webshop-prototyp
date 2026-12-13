import { describe, expect, it } from 'vitest';
import {
  OPTIONEN,
  aktiveFilter,
  bereichText,
  centAlsEuro,
  euroInCent,
  hatFilter,
  leseFilter,
  listenUrl,
  rpcParameter,
  sterneText,
  trefferText,
  vereinheitlicht,
  zuruecksetzenUrl,
} from './produktliste.js';

const lies = (query) => leseFilter(new URLSearchParams(query));

const A2 =
  'kategorie=laufschuhe&farbe=blau&groesse=43&verfuegbar=1&preis_max=90&bewertung_min=4&sort=preis_aufsteigend';

describe('leseFilter', () => {
  it('liest alle Parameter der Testaufgabe A2', () => {
    expect(lies(A2)).toEqual({
      q: '',
      woerter: [],
      kategorie: 'laufschuhe',
      marke: null,
      groesse: '43',
      farbe: 'Blau',
      preisMinCent: null,
      preisMaxCent: 9000,
      bewertungMin: 4,
      verfuegbar: true,
      sort: 'preis_aufsteigend',
      seite: 1,
    });
  });

  it('liefert ohne Parameter Neuheit, Seite 1 und keine Filter', () => {
    const filter = lies('');
    expect(filter.sort).toBe('neuheit');
    expect(filter.seite).toBe(1);
    expect(hatFilter(filter)).toBe(false);
  });

  it('nimmt mit Suchbegriff Relevanz als Standard', () => {
    expect(lies('q=Laufschuh').sort).toBe('relevanz');
    expect(lies('q=Laufschuh&sort=preis_absteigend').sort).toBe('preis_absteigend');
  });

  it('ignoriert Relevanz ohne Suchbegriff', () => {
    expect(lies('sort=relevanz').sort).toBe('neuheit');
    expect(lies('q=%25%25&sort=relevanz').sort).toBe('neuheit');
  });

  it('erkennt Werte unabhängig von Groß- und Kleinschreibung, Umlauten und Strichen', () => {
    expect(lies('farbe=Weiß').farbe).toBe('Weiß');
    expect(lies('farbe=weiss').farbe).toBe('Weiß');
    expect(lies('farbe=GRUEN').farbe).toBe('Grün');
    expect(lies('marke=PACEVO').marke).toBe('Pacevo');
    expect(lies('groesse=xl').groesse).toBe('XL');
    expect(lies('groesse=39-42').groesse).toBe('39–42');
    expect(lies('groesse=39–42').groesse).toBe('39–42');
    expect(lies('groesse=s/m').groesse).toBe('S/M');
    expect(lies('kategorie=Laufschuhe').kategorie).toBe('laufschuhe');
    expect(lies('kategorie=Rucksäcke').kategorie).toBe('rucksaecke');
    expect(lies('kategorie=zubehör').kategorie).toBe('zubehoer');
    expect(lies('kategorie=ZUBEHOER').kategorie).toBe('zubehoer');
  });

  it.each([
    ['kategorie=socken', 'kategorie', null],
    ['marke=Adidas', 'marke', null],
    ['farbe=lila', 'farbe', null],
    ['groesse=47', 'groesse', null],
    ['preis_max=abc', 'preisMaxCent', null],
    ['preis_max=-5', 'preisMaxCent', null],
    ['preis_min=1e3', 'preisMinCent', null],
    ['preis_min=12.345', 'preisMinCent', null],
    ['preis_max=9999999', 'preisMaxCent', null],
    ['bewertung_min=6', 'bewertungMin', null],
    ['bewertung_min=0', 'bewertungMin', null],
    ['bewertung_min=viele', 'bewertungMin', null],
    ['bewertung_min=4.25', 'bewertungMin', null],
    ['verfuegbar=0', 'verfuegbar', false],
    ['verfuegbar=vielleicht', 'verfuegbar', false],
    ['sort=zufall', 'sort', 'neuheit'],
    ['seite=0', 'seite', 1],
    ['seite=-2', 'seite', 1],
    ['seite=x', 'seite', 1],
    ['seite=2.5', 'seite', 1],
    ['seite=99999999', 'seite', 1],
  ])('ignoriert den ungültigen Wert %s', (query, feld, standard) => {
    expect(lies(query)[feld]).toBe(standard);
  });

  it('liest Preise mit Komma oder Punkt in Cent', () => {
    expect(lies('preis_min=79,95').preisMinCent).toBe(7995);
    expect(lies('preis_min=79.95').preisMinCent).toBe(7995);
    expect(lies('preis_max=80').preisMaxCent).toBe(8000);
    expect(lies('preis_max=0').preisMaxCent).toBe(0);
  });

  it('liest Mindestbewertung und Seite', () => {
    expect(lies('bewertung_min=4,5').bewertungMin).toBe(4.5);
    expect(lies('bewertung_min=5').bewertungMin).toBe(5);
    expect(lies('seite=3').seite).toBe(3);
    expect(lies('verfuegbar=true').verfuegbar).toBe(true);
  });

  it('übernimmt nur Suchbegriffe mit echten Wörtern', () => {
    expect(lies('q=  Trinkflasche  ').q).toBe('Trinkflasche');
    expect(lies('q=%25').q).toBe('');
  });
});

describe('euroInCent und centAlsEuro', () => {
  it('rechnen ohne Rundungsfehler hin und zurück', () => {
    expect(euroInCent('0.29')).toBe(29);
    expect(euroInCent('19,99')).toBe(1999);
    expect(euroInCent('')).toBeNull();
    expect(euroInCent(null)).toBeNull();
    expect(centAlsEuro(9000)).toBe('90');
    expect(centAlsEuro(7995)).toBe('79.95');
    expect(centAlsEuro(1950)).toBe('19.50');
  });
});

describe('rpcParameter', () => {
  it('baut die Argumente für produkte_filtern mit Versatz aus der Seite', () => {
    expect(rpcParameter(lies(`${A2}&seite=3`))).toEqual({
      p_woerter: [],
      p_kategorie: 'laufschuhe',
      p_marke: null,
      p_groesse: '43',
      p_farbe: 'Blau',
      p_preis_min_cent: null,
      p_preis_max_cent: 9000,
      p_bewertung_min: 4,
      p_verfuegbar: true,
      p_sort: 'preis_aufsteigend',
      p_limit: 24,
      p_offset: 48,
    });
  });

  it('übergibt die bereinigten Suchwörter', () => {
    expect(rpcParameter(lies('q=schuh pacevo')).p_woerter).toEqual(['schuh', 'pacevo']);
  });
});

describe('listenUrl', () => {
  it('schreibt alle Filter in einheitlicher Form und lässt die Seite weg', () => {
    expect(listenUrl(lies(`${A2}&seite=2`))).toBe(
      '/produkte?kategorie=laufschuhe&groesse=43&farbe=blau&preis_max=90&bewertung_min=4&verfuegbar=1&sort=preis_aufsteigend',
    );
  });

  it('lässt die Standardsortierung und ungültige Werte weg', () => {
    expect(listenUrl(lies('sort=neuheit&farbe=lila'))).toBe('/produkte');
    expect(listenUrl(lies('q=Jacke&sort=relevanz'))).toBe('/produkte?q=Jacke');
  });

  it('kodiert Sonderzeichen', () => {
    expect(listenUrl(lies('groesse=39–42&farbe=Weiß'))).toBe('/produkte?groesse=39-42&farbe=weiss');
    expect(listenUrl(lies('groesse=S/M'))).toBe('/produkte?groesse=S%2FM');
    expect(listenUrl(lies('q=Edelstahl Flasche'))).toBe('/produkte?q=Edelstahl+Flasche');
  });

  it('ergibt beim erneuten Lesen denselben Filter', () => {
    const filter = lies(`${A2}&marke=pacevo&preis_min=19,50&q=schuh`);
    const url = new URL(listenUrl(filter), 'http://localhost');
    expect(lies(url.search)).toEqual(filter);
  });
});

describe('aktiveFilter', () => {
  it('listet jeden Filter mit Link, der nur diesen entfernt', () => {
    const liste = aktiveFilter(lies(`${A2}&seite=2`));
    expect(liste.map((f) => f.text)).toEqual([
      'Kategorie: Laufschuhe',
      'Größe: 43',
      'Farbe: Blau',
      'Preis bis 90,00\u00a0€',
      'Mindestens 4 Sterne',
      'Nur verfügbare Produkte',
    ]);
    const farbe = liste.find((f) => f.text === 'Farbe: Blau');
    expect(farbe?.href).toBe(
      '/produkte?kategorie=laufschuhe&groesse=43&preis_max=90&bewertung_min=4&verfuegbar=1&sort=preis_aufsteigend',
    );
    for (const { href } of liste) expect(href).not.toContain('seite=');
  });

  it('zeigt auch Suchbegriff, Marke und Mindestpreis', () => {
    const liste = aktiveFilter(lies('q=Jacke&marke=nordlauf&preis_min=50'));
    expect(liste).toEqual([
      { text: 'Suchbegriff: „Jacke“', href: '/produkte?marke=nordlauf&preis_min=50' },
      { text: 'Marke: Nordlauf', href: '/produkte?q=Jacke&preis_min=50' },
      { text: 'Preis ab 50,00\u00a0€', href: '/produkte?q=Jacke&marke=nordlauf' },
    ]);
  });

  it('nimmt beim Entfernen des Suchbegriffs auch die Sortierung nach Relevanz weg', () => {
    const [suche] = aktiveFilter(lies('q=Jacke&sort=relevanz&kategorie=jacken'));
    expect(suche.href).toBe('/produkte?kategorie=jacken');
  });

  it('ist ohne Filter leer', () => {
    expect(aktiveFilter(lies('sort=bewertung&seite=2'))).toEqual([]);
  });
});

describe('zuruecksetzenUrl und hatFilter', () => {
  it('entfernt alle Filter, behält Suchbegriff und Sortierung', () => {
    const filter = lies(`${A2}&q=schuh`);
    expect(zuruecksetzenUrl(filter)).toBe('/produkte?q=schuh&sort=preis_aufsteigend');
    expect(hatFilter(filter)).toBe(true);
    expect(hatFilter(lies('q=schuh'))).toBe(false);
  });
});

describe('Texte', () => {
  it('nennt den angezeigten Bereich nur, wenn es mehrere Seiten gibt', () => {
    expect(bereichText(90, 1, 24)).toBe('Angezeigt: Produkte 1–24 von 90 (Seite 1 von 4)');
    expect(bereichText(90, 4, 18)).toBe('Angezeigt: Produkte 73–90 von 90 (Seite 4 von 4)');
    expect(bereichText(24, 1, 24)).toBe('');
    expect(bereichText(90, 9, 0)).toBe('');
  });

  it('nennt die Trefferzahl in Einzahl und Mehrzahl', () => {
    expect(trefferText(0)).toBe('0 Produkte');
    expect(trefferText(1)).toBe('1 Produkt');
    expect(trefferText(37)).toBe('37 Produkte');
  });

  it('nennt die Mindestbewertung in Sternen', () => {
    expect(sterneText(1)).toBe('1 Stern');
    expect(sterneText(4)).toBe('4 Sterne');
    expect(sterneText(4.5)).toBe('4,5 Sterne');
  });

  it('vereinheitlicht Eingaben', () => {
    expect(vereinheitlicht(' Größe – Weiß ')).toBe('groesse - weiss');
  });
});

describe('OPTIONEN', () => {
  it('hat für jedes Auswahlfeld eindeutige URL-Werte, die leseFilter wieder erkennt', () => {
    for (const [feld, optionen] of Object.entries(OPTIONEN)) {
      const werte = optionen.map((o) => o.wert);
      expect(new Set(werte).size, feld).toBe(werte.length);
      for (const { wert } of optionen) {
        const filter = lies(new URLSearchParams({ [feld]: wert }).toString());
        expect(filter[feld], `${feld}=${wert}`).not.toBeNull();
      }
    }
  });
});
