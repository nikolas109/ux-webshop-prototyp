// Prüft die eingerichtete Supabase-Datenbank nur mit dem Anon-Key, also mit denselben
// Rechten wie der Shop: Sind alle Seed-Daten da, funktionieren View, Suche und die Funktion produkte_filtern, und ist
// Schreiben verboten?
//
//   npm run db:pruefen        liest SUPABASE_URL und SUPABASE_ANON_KEY aus der Umgebung bzw. .env
//
// Gibt keine Zugangsdaten aus. Läuft nicht in der CI (das Projekt kann pausiert sein).

import { erstelleClient } from '../src/lib/db-client.js';
import { leseFilter, rpcParameter } from '../src/lib/produktliste.js';
import { suchFilter, suchWoerter } from '../src/lib/suche.js';
import { PRODUKTE } from '../supabase/seed/produkte.mjs';

const db = erstelleClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
let fehler = 0;

function ergebnis(ok, text, detail) {
  console.log(`  ${ok ? 'ok    ' : 'FEHLER'} ${text}${!ok && detail ? `: ${detail}` : ''}`);
  if (!ok) fehler += 1;
}

async function produkteVergleichen() {
  const { data, error } = await db
    .from('products')
    .select(
      'slug, name, kategorie, marke, preis_cent, bewertung, hervorgehoben, product_variants(sku, groesse, farbe, lagerbestand)',
    )
    .order('id');
  if (error) return ergebnis(false, 'Produkte lesen', `${error.code} ${error.message}`);

  ergebnis(
    data.length === PRODUKTE.length,
    `${PRODUKTE.length} Produkte`,
    `${data.length} gefunden`,
  );
  const nachSlug = new Map(data.map((p) => [p.slug, p]));
  const abweichungen = [];
  for (const soll of PRODUKTE) {
    const ist = nachSlug.get(soll.slug);
    if (!ist) {
      abweichungen.push(`${soll.slug} fehlt`);
      continue;
    }
    for (const feld of ['name', 'kategorie', 'marke', 'preis_cent', 'hervorgehoben']) {
      if (ist[feld] !== soll[feld]) abweichungen.push(`${soll.slug}.${feld}`);
    }
    if (Number(ist.bewertung) !== soll.bewertung) abweichungen.push(`${soll.slug}.bewertung`);
    const varianten = new Map(ist.product_variants.map((v) => [v.sku, v]));
    if (varianten.size !== soll.varianten.length)
      abweichungen.push(`${soll.slug}: Anzahl Varianten`);
    for (const v of soll.varianten) {
      const iv = varianten.get(v.sku);
      if (
        !iv ||
        iv.lagerbestand !== v.lagerbestand ||
        iv.groesse !== v.groesse ||
        iv.farbe !== v.farbe
      ) {
        abweichungen.push(v.sku);
      }
    }
  }
  ergebnis(
    abweichungen.length === 0,
    'Produkte und Varianten wie in supabase/seed/produkte.mjs',
    abweichungen.slice(0, 10).join(', ') + (abweichungen.length > 10 ? ' …' : ''),
  );
}

async function viewPruefen() {
  const { data, error } = await db
    .from('products_mit_verfuegbarkeit')
    .select('slug')
    .eq('verfuegbar', false)
    .order('id');
  if (error)
    return ergebnis(false, 'View products_mit_verfuegbarkeit', `${error.code} ${error.message}`);
  const erwartet = PRODUKTE.filter((p) => p.varianten.every((v) => v.lagerbestand === 0)).map(
    (p) => p.slug,
  );
  const ist = data.map((p) => p.slug);
  ergebnis(
    JSON.stringify(ist) === JSON.stringify(erwartet),
    'View: nicht verfügbare Produkte',
    ist.join(', '),
  );
}

async function suchePruefen(q, erwarteterSlug) {
  let abfrage = db.from('products').select('slug');
  for (const wort of suchWoerter(q)) abfrage = abfrage.or(suchFilter(wort));
  const { data, error } = await abfrage;
  if (error) return ergebnis(false, `Suche „${q}“`, `${error.code} ${error.message}`);
  ergebnis(
    data.some((p) => p.slug === erwarteterSlug),
    `Suche „${q}“ findet ${erwarteterSlug}`,
    `${data.length} Treffer ohne dieses Produkt`,
  );
}

async function filternPruefen() {
  // Testaufgabe A2 so, wie die Seite /produkte sie abfragt
  const query =
    'kategorie=laufschuhe&farbe=blau&groesse=43&verfuegbar=1&preis_max=90&bewertung_min=4&sort=preis_aufsteigend';
  const { data, error } = await db.rpc(
    'produkte_filtern',
    rpcParameter(leseFilter(new URLSearchParams(query))),
  );
  if (error) {
    const hinweis =
      error.code === 'PGRST202'
        ? " (Migration 20261215000000_produkte_filtern.sql ausgeführt? Sonst im SQL Editor: notify pgrst, 'reload schema';)"
        : '';
    return ergebnis(false, 'Funktion produkte_filtern', `${error.code} ${error.message}${hinweis}`);
  }
  const slugs = data.produkte.map((p) => p.slug).join(', ');
  ergebnis(
    data.treffer === 2 && slugs === 'pacevo-swift-run-2, trailwerk-road-pro',
    'produkte_filtern: A2 liefert Swift Run 2 vor Road Pro',
    `${data.treffer} Treffer: ${slugs}`,
  );
}

async function schreibenVerboten() {
  // Harmlos, falls die Rechte doch falsch wären: Das Update trifft keine Zeile, und der
  // Insert scheitert am Check-Constraint (negativer Preis).
  const versuche = [
    [
      'Update products',
      () => db.from('products').update({ name: 'x' }).eq('slug', 'gibt-es-nicht'),
    ],
    [
      'Delete product_variants',
      () => db.from('product_variants').delete().eq('sku', 'GIBT-ES-NICHT'),
    ],
    [
      'Insert products',
      () =>
        db.from('products').insert({
          slug: 'rechte-test',
          name: 'x',
          beschreibung: 'x',
          kategorie: 'zubehoer',
          marke: 'x',
          preis_cent: -1,
          bewertung: 0,
          bild_url: 'x',
          bild_alt: 'x',
        }),
    ],
  ];
  for (const [text, versuch] of versuche) {
    const { error } = await versuch();
    ergebnis(error?.code === '42501', `${text} als anon verboten`, error ? error.code : 'erlaubt');
  }
}

console.log('Datenbank prüfen (Rolle anon)\n');
await produkteVergleichen();
await viewPruefen();
await suchePruefen('Flasche', 'feldkind-edelstahl-trinkflasche-750-ml');
await suchePruefen('schuh pacevo', 'pacevo-swift-run-2');
await filternPruefen();
await schreibenVerboten();

console.log(fehler === 0 ? '\nAlles in Ordnung.' : `\n${fehler} Fehler.`);
process.exitCode = fehler === 0 ? 0 : 1;
