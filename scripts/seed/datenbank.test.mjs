// Spielt Migration und Seed in ein echtes Postgres (PGlite, läuft im Prozess) ein und prüft
// Schema, Rechte, View und Abfragen. Die Rollen anon und authenticated werden wie bei Supabase
// angelegt, inklusive der Standardrechte älterer Projekte, damit der revoke mitgetestet wird.

import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { leseFilter, rpcParameter } from '../../src/lib/produktliste.js';
import { passtZuSuche } from '../../src/lib/suche.js';
import { PRODUKTE } from '../../supabase/seed/produkte.mjs';

const MIGRATIONEN_ORDNER = new URL('../../supabase/migrations/', import.meta.url);
/** Alle Migrationen in der Reihenfolge ihrer Zeitstempel. */
const MIGRATIONEN = readdirSync(MIGRATIONEN_ORDNER)
  .filter((datei) => datei.endsWith('.sql'))
  .sort()
  .map((datei) => readFileSync(new URL(datei, MIGRATIONEN_ORDNER), 'utf8'));
const SEED = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8');

const SUPABASE_NACHBAU = `
  create schema extensions;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public, extensions to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

/** @type {PGlite} */
let db;

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(SUPABASE_NACHBAU);
  for (const migration of MIGRATIONEN) await db.exec(migration);
  await db.exec(SEED);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

/** Führt SQL als Rolle aus und gibt Zeilen oder den Fehlercode zurück. */
async function alsRolle(rolle, sql) {
  await db.exec(`set role ${rolle}`);
  try {
    return { zeilen: (await db.query(sql)).rows };
  } catch (fehler) {
    return { code: fehler.code };
  } finally {
    await db.exec('reset role');
  }
}

describe('Migration und Seed', () => {
  it('spielen alle Produkte und Varianten ein', async () => {
    const produkte = await db.query('select count(*)::int as n from public.products');
    const varianten = await db.query('select count(*)::int as n from public.product_variants');
    expect(produkte.rows[0].n).toBe(PRODUKTE.length);
    expect(varianten.rows[0].n).toBe(PRODUKTE.reduce((s, p) => s + p.varianten.length, 0));
  });

  it('ergeben bei erneutem Einspielen dieselben IDs', async () => {
    const vorher = await db.query(
      "select id from public.products where slug = 'trailwerk-daypack-22'",
    );
    await db.exec(SEED);
    const nachher = await db.query(
      "select id from public.products where slug = 'trailwerk-daypack-22'",
    );
    expect(nachher.rows).toEqual(vorher.rows);
    const erstes = await db.query('select slug from public.products where id = 1');
    expect(erstes.rows[0].slug).toBe(PRODUKTE[0].slug);
  });

  it('legen die Varianten in der Reihenfolge der Seed-Daten an', async () => {
    const { rows } = await db.query(`
      select v.groesse from public.product_variants v
      join public.products p on p.id = v.product_id
      where p.slug = 'nordlauf-sturmkamm' and v.farbe = 'Rot' order by v.id`);
    expect(rows.map((r) => r.groesse)).toEqual(['S', 'M', 'L', 'XL']);
  });

  it('legen die geforderten Indizes an', async () => {
    const { rows } = await db.query(
      "select indexdef from pg_indexes where schemaname = 'public' order by indexname",
    );
    const definitionen = rows.map((r) => r.indexdef).join('\n');
    for (const teil of [
      'products USING btree (kategorie)',
      'products USING btree (marke)',
      'products USING btree (preis_cent)',
      'product_variants USING btree (product_id)',
      'products USING gin (name extensions.gin_trgm_ops)',
      'products USING gin (beschreibung extensions.gin_trgm_ops)',
      'products USING gin (marke extensions.gin_trgm_ops)',
    ]) {
      expect(definitionen).toContain(teil);
    }
  });
});

describe('Regeln im Schema', () => {
  it('erlaubt je Produkt nur eine Variante ohne Größe und Farbe', async () => {
    const ergebnis = await db
      .exec(
        `insert into public.product_variants (product_id, groesse, farbe, lagerbestand, sku)
         select id, null, null, 1, 'DOPPELT' from public.products
         where slug = 'feldkind-edelstahl-trinkflasche-750-ml'`,
      )
      .catch((fehler) => fehler.code);
    expect(ergebnis).toBe('23505');
  });

  it('lehnt negative Preise, Bestände und unbekannte Kategorien ab', async () => {
    const fehler = async (sql) => db.exec(sql).catch((f) => f.code);
    expect(await fehler('update public.products set preis_cent = -1 where id = 1')).toBe('23514');
    expect(await fehler('update public.product_variants set lagerbestand = -1 where id = 1')).toBe(
      '23514',
    );
    expect(await fehler("update public.products set kategorie = 'socken' where id = 1")).toBe(
      '23514',
    );
  });
});

describe('Rechte (Row Level Security)', () => {
  it('ist an beiden Tabellen aktiv', async () => {
    const { rows } = await db.query(`
      select relname, relrowsecurity from pg_class
      where relname in ('products', 'product_variants') order by relname`);
    expect(rows).toEqual([
      { relname: 'product_variants', relrowsecurity: true },
      { relname: 'products', relrowsecurity: true },
    ]);
  });

  it('lässt anon Produkte, Varianten und die View lesen', async () => {
    for (const tabelle of ['products', 'product_variants', 'products_mit_verfuegbarkeit']) {
      const { zeilen, code } = await alsRolle('anon', `select count(*)::int as n from ${tabelle}`);
      expect(code, tabelle).toBeUndefined();
      expect(zeilen[0].n, tabelle).toBeGreaterThan(0);
    }
  });

  it('verbietet anon jedes Schreiben', async () => {
    const versuche = [
      "insert into products (slug) values ('neu')",
      "update products set name = 'x' where id = 1",
      'delete from products where id = 1',
      "insert into product_variants (product_id, sku) values (1, 'NEU')",
      'update product_variants set lagerbestand = 0 where id = 1',
      'delete from product_variants where id = 1',
      'truncate products cascade',
    ];
    for (const sql of versuche) {
      expect((await alsRolle('anon', sql)).code, sql).toBe('42501');
    }
  });

  it('gibt authenticated keine Rechte (der Shop hat keine Anmeldung)', async () => {
    expect((await alsRolle('authenticated', 'select 1 from products limit 1')).code).toBe('42501');
  });
});

describe('View products_mit_verfuegbarkeit', () => {
  it('markiert genau die Produkte ohne Lagerbestand als nicht verfügbar', async () => {
    const { zeilen } = await alsRolle(
      'anon',
      'select slug from products_mit_verfuegbarkeit where not verfuegbar order by id',
    );
    const erwartet = PRODUKTE.filter((p) => p.varianten.every((v) => v.lagerbestand === 0)).map(
      (p) => p.slug,
    );
    expect(zeilen.map((z) => z.slug)).toEqual(erwartet);
  });
});

describe('Abfragen für die Testaufgaben', () => {
  it('A1: ilike findet „Trinkflasche“ mit dem Wortteil „flasche“', async () => {
    const { zeilen } = await alsRolle(
      'anon',
      `select slug from products
       where name ilike '%flasche%' or beschreibung ilike '%flasche%' or marke ilike '%flasche%'`,
    );
    expect(zeilen.map((z) => z.slug)).toContain('feldkind-edelstahl-trinkflasche-750-ml');
  });

  it('A1: „Schuh“ findet Laufschuhe', async () => {
    const { zeilen } = await alsRolle(
      'anon',
      "select count(*)::int as n from products where kategorie = 'laufschuhe' and (name ilike '%schuh%' or beschreibung ilike '%schuh%')",
    );
    expect(zeilen[0].n).toBe(PRODUKTE.filter((p) => p.kategorie === 'laufschuhe').length);
  });

  it('A2: Filter auf dieselbe Variante liefert Swift Run 2 vor Road Pro', async () => {
    const { zeilen } = await alsRolle(
      'anon',
      `select p.slug from products p
       where p.kategorie = 'laufschuhe' and p.preis_cent <= 9000 and p.bewertung >= 4.0
         and exists (select 1 from product_variants v
                     where v.product_id = p.id and v.farbe = 'Blau' and v.groesse = '43'
                       and v.lagerbestand > 0)
       order by p.preis_cent`,
    );
    expect(zeilen.map((z) => z.slug)).toEqual(['pacevo-swift-run-2', 'trailwerk-road-pro']);
  });
});

// Produktliste (#9) ----------------------------------------------------------

/** Ruft produkte_filtern als anon mit benannten Argumenten auf. */
async function filtern(argumente) {
  const namen = Object.keys(argumente);
  const liste = namen.map((name, i) => `${name} => $${i + 1}`).join(', ');
  await db.exec('set role anon');
  try {
    const ergebnis = await db.query(
      `select public.produkte_filtern(${liste}) as e`,
      Object.values(argumente),
    );
    return ergebnis.rows[0].e;
  } finally {
    await db.exec('reset role');
  }
}

/** Wie die Seite /produkte: URL-Parameter lesen und die Funktion aufrufen. */
function produkteZurUrl(query, seitengroesse = 100) {
  return filtern(rpcParameter(leseFilter(new URLSearchParams(query)), seitengroesse));
}

const slugs = (ergebnis) => ergebnis.produkte.map((p) => p.slug);

const AUSVERKAUFT = PRODUKTE.filter((p) => p.varianten.every((v) => v.lagerbestand === 0));

/** Nachbau der Filterregeln in JavaScript über die Seed-Daten (id = Position im Seed). */
function erwartet(query) {
  const f = leseFilter(new URLSearchParams(query));
  const passendeVariante = (p) =>
    (!f.groesse && !f.farbe && !f.verfuegbar) ||
    p.varianten.some(
      (v) =>
        (!f.groesse || v.groesse === f.groesse) &&
        (!f.farbe || v.farbe === f.farbe) &&
        (!f.verfuegbar || v.lagerbestand > 0),
    );
  const treffer = PRODUKTE.map((p, i) => ({ ...p, id: i + 1 })).filter(
    (p) =>
      (!f.kategorie || p.kategorie === f.kategorie) &&
      (!f.marke || p.marke === f.marke) &&
      (f.preisMinCent === null || p.preis_cent >= f.preisMinCent) &&
      (f.preisMaxCent === null || p.preis_cent <= f.preisMaxCent) &&
      (f.bewertungMin === null || p.bewertung >= f.bewertungMin) &&
      passtZuSuche(p, f.woerter) &&
      passendeVariante(p),
  );
  const vergleich = {
    preis_aufsteigend: (a, b) => a.preis_cent - b.preis_cent,
    preis_absteigend: (a, b) => b.preis_cent - a.preis_cent,
    bewertung: (a, b) => b.bewertung - a.bewertung,
    neuheit: (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  }[f.sort];
  return treffer.sort((a, b) => vergleich(a, b) || a.id - b.id).map((p) => p.slug);
}

describe('Funktion produkte_filtern', () => {
  it('A2: Laufschuhe Blau 43 auf Lager, bis 90 €, ab 4 Sterne, Preis aufsteigend', async () => {
    const ergebnis = await produkteZurUrl(
      'kategorie=laufschuhe&farbe=blau&groesse=43&verfuegbar=1&preis_max=90&bewertung_min=4&sort=preis_aufsteigend',
    );
    expect(ergebnis.treffer).toBe(2);
    expect(slugs(ergebnis)).toEqual(['pacevo-swift-run-2', 'trailwerk-road-pro']);
    expect(ergebnis.produkte[0]).toEqual({
      slug: 'pacevo-swift-run-2',
      name: 'Pacevo Swift Run 2',
      marke: 'Pacevo',
      preis_cent: 7995,
      bewertung: 4.3,
      anzahl_bewertungen: 186,
      bild_url: '/bilder/produkte/laufschuh.svg',
      bild_alt: 'Symbolbild Laufschuh für Pacevo Swift Run 2',
      verfuegbar: true,
    });
  });

  it('bezieht Größe, Farbe und Verfügbarkeit auf dieselbe Variante', async () => {
    // Tempo Lite: Blau 43 ausverkauft, Rot 43 und Blau in anderen Größen lieferbar
    const ohneLager = await produkteZurUrl('kategorie=laufschuhe&farbe=blau&groesse=43');
    expect(slugs(ohneLager)).toContain('nordlauf-tempo-lite');
    const mitLager = await produkteZurUrl(
      'kategorie=laufschuhe&farbe=blau&groesse=43&verfuegbar=1',
    );
    expect(slugs(mitLager)).not.toContain('nordlauf-tempo-lite');
    const rot = await produkteZurUrl('farbe=rot&groesse=43&verfuegbar=1');
    expect(slugs(rot)).toContain('nordlauf-tempo-lite');
  });

  it('„nur verfügbare“ blendet ganz ausverkaufte Produkte aus', async () => {
    const alle = slugs(await produkteZurUrl(''));
    const verfuegbar = slugs(await produkteZurUrl('verfuegbar=1'));
    expect(alle).toContain('alpenfink-fluggang');
    expect(verfuegbar).not.toContain('alpenfink-fluggang');
    expect(verfuegbar).toHaveLength(alle.length - AUSVERKAUFT.length);
  });

  it.each([
    '',
    'kategorie=jacken',
    'marke=pacevo&sort=preis_absteigend',
    'groesse=XL&farbe=schwarz&verfuegbar=1&sort=bewertung',
    'preis_min=20&preis_max=60&sort=preis_aufsteigend',
    'bewertung_min=4.5',
    'q=flasche&sort=preis_aufsteigend',
    'q=schuh pacevo&sort=neuheit',
    'groesse=39-42',
    'kategorie=zubehoer&farbe=lila',
  ])('liefert dieselben Produkte wie der Nachbau in JavaScript: „%s“', async (query) => {
    const ergebnis = await produkteZurUrl(query);
    const soll = erwartet(query);
    expect(slugs(ergebnis)).toEqual(soll);
    expect(ergebnis.treffer).toBe(soll.length);
  });

  it('findet Wortteile und verlangt alle Suchwörter', async () => {
    expect(slugs(await produkteZurUrl('q=flasche'))).toContain(
      'feldkind-edelstahl-trinkflasche-750-ml',
    );
    const beide = slugs(await produkteZurUrl('q=schuh pacevo'));
    expect(beide.length).toBeGreaterThan(0);
    for (const slug of beide) expect(slug.startsWith('pacevo-')).toBe(true);
  });

  it('sortiert nach Relevanz: Treffer im Namen zuerst', async () => {
    const ergebnis = await produkteZurUrl('q=swift run');
    expect(slugs(ergebnis).slice(0, 3).sort()).toEqual([
      'pacevo-swift-run-1',
      'pacevo-swift-run-2',
      'pacevo-swift-run-3',
    ]);
  });

  it('wertet „relevanz“ ohne Suchwörter wie „neuheit“', async () => {
    const ohneSuche = await filtern({ p_sort: 'relevanz' });
    const neuheit = await filtern({ p_sort: 'neuheit' });
    expect(slugs(ohneSuche)).toEqual(slugs(neuheit));
  });

  it.each(['neuheit', 'preis_aufsteigend', 'preis_absteigend', 'bewertung', 'relevanz'])(
    'blättert bei Sortierung %s ohne Dopplungen und Lücken',
    async (sort) => {
      const query = `q=e&sort=${sort}`;
      const gesamt = await produkteZurUrl(query);
      expect(gesamt.treffer).toBeGreaterThan(20);
      const filter = leseFilter(new URLSearchParams(query));
      const gesammelt = [];
      for (let seite = 1; seite <= Math.ceil(gesamt.treffer / 7); seite++) {
        const teil = await filtern(rpcParameter({ ...filter, seite }, 7));
        expect(teil.treffer).toBe(gesamt.treffer);
        gesammelt.push(...slugs(teil));
      }
      expect(new Set(gesammelt).size).toBe(gesammelt.length);
      expect(gesammelt).toEqual(slugs(gesamt));
    },
  );

  it('liefert die Trefferzahl auch für eine Seite hinter dem Ende', async () => {
    const ergebnis = await produkteZurUrl('kategorie=jacken&seite=99', 24);
    expect(ergebnis.treffer).toBe(PRODUKTE.filter((p) => p.kategorie === 'jacken').length);
    expect(ergebnis.produkte).toEqual([]);
  });

  it('begrenzt Seitengröße und Versatz', async () => {
    expect((await filtern({ p_limit: 0 })).produkte).toHaveLength(1);
    expect((await filtern({ p_limit: -5, p_offset: -3 })).produkte).toHaveLength(1);
    expect((await filtern({ p_limit: 1000 })).produkte.length).toBeLessThanOrEqual(100);
  });

  it('darf nur von anon ausgeführt werden', async () => {
    const sql = 'select public.produkte_filtern() as e';
    expect((await alsRolle('anon', sql)).code).toBeUndefined();
    expect((await alsRolle('authenticated', sql)).code).toBe('42501');
  });
});
