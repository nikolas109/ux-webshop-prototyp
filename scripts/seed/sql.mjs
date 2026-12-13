// Erzeugt supabase/seed.sql aus den Seed-Daten (supabase/seed/produkte.mjs).

const PRODUKT_SPALTEN = [
  'slug',
  'name',
  'beschreibung',
  'kategorie',
  'marke',
  'preis_cent',
  'bewertung',
  'anzahl_bewertungen',
  'bild_url',
  'bild_alt',
  'hervorgehoben',
  'created_at',
];

/**
 * SQL-Literal für einen Wert: Text in einfachen Anführungszeichen (' verdoppelt),
 * Zahlen und Wahrheitswerte direkt, null als null.
 * @param {string | number | boolean | null} wert
 * @returns {string}
 */
export function sqlWert(wert) {
  if (wert === null || wert === undefined) return 'null';
  if (typeof wert === 'boolean') return wert ? 'true' : 'false';
  if (typeof wert === 'number') {
    if (!Number.isFinite(wert)) throw new Error(`Ungültige Zahl: ${wert}`);
    return String(wert);
  }
  if (typeof wert === 'string') return `'${wert.replaceAll("'", "''")}'`;
  throw new Error(`Nicht unterstützter Typ: ${typeof wert}`);
}

/**
 * SQL für den kompletten Seed in einer Transaktion. Leert vorher beide Tabellen und setzt
 * die IDs zurück, damit erneutes Ausführen denselben Stand ergibt.
 * @param {ReadonlyArray<any>} produkte
 * @returns {string}
 */
export function seedSql(produkte) {
  const produktZeilen = produkte.map(
    (p) => `  (${PRODUKT_SPALTEN.map((spalte) => sqlWert(p[spalte])).join(', ')})`,
  );
  // nr hält die Reihenfolge der Definition (z. B. S, M, L, XL) für die IDs der Varianten.
  const variantenZeilen = produkte
    .flatMap((p) => p.varianten.map((v) => [p.slug, v.groesse, v.farbe, v.lagerbestand, v.sku]))
    .map((werte, i) => `  (${[i + 1, ...werte].map((w) => sqlWert(w)).join(', ')})`);

  return [
    '-- Seed-Daten für Produkte und Varianten (#8).',
    '-- Erzeugt mit `npm run db:seed-sql` aus supabase/seed/produkte.mjs. Nicht von Hand ändern.',
    '-- Im Supabase-SQL-Editor nach der Migration ausführen. Ersetzt alle Produkte und Varianten.',
    '',
    'begin;',
    '',
    'truncate table public.product_variants, public.products restart identity;',
    '',
    `insert into public.products (${PRODUKT_SPALTEN.join(', ')}) values`,
    `${produktZeilen.join(',\n')};`,
    '',
    'insert into public.product_variants (product_id, groesse, farbe, lagerbestand, sku)',
    'select p.id, v.groesse::text, v.farbe::text, v.lagerbestand, v.sku',
    'from (values',
    variantenZeilen.join(',\n'),
    ') as v (nr, slug, groesse, farbe, lagerbestand, sku)',
    'join public.products p on p.slug = v.slug',
    'order by v.nr;',
    '',
    'commit;',
    '',
  ].join('\n');
}
