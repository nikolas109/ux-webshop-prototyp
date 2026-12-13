// Spielt Migration und Seed in ein echtes Postgres (PGlite, läuft im Prozess) ein und prüft
// Schema, Rechte, View und Abfragen. Die Rollen anon und authenticated werden wie bei Supabase
// angelegt, inklusive der Standardrechte älterer Projekte, damit der revoke mitgetestet wird.

import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PRODUKTE } from '../../supabase/seed/produkte.mjs';

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/20261214000000_schema.sql', import.meta.url),
  'utf8',
);
const SEED = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8');

const SUPABASE_NACHBAU = `
  create schema extensions;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public, extensions to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

/** @type {PGlite} */
let db;

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(SUPABASE_NACHBAU);
  await db.exec(MIGRATION);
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
