// Kategorien des Shops: Schlüssel (Spalte products.kategorie, URL-Parameter „kategorie“)
// und Anzeigename. Die Datenbank prüft dieselben Schlüssel per Check-Constraint
// (supabase/migrations/20261214000000_schema.sql).

/** @type {ReadonlyArray<{ schluessel: string, name: string }>} */
export const KATEGORIEN = Object.freeze([
  { schluessel: 'laufschuhe', name: 'Laufschuhe' },
  { schluessel: 'wanderschuhe', name: 'Wanderschuhe' },
  { schluessel: 'jacken', name: 'Jacken' },
  { schluessel: 'funktionsshirts', name: 'Funktionsshirts' },
  { schluessel: 'rucksaecke', name: 'Rucksäcke' },
  { schluessel: 'zubehoer', name: 'Zubehör' },
]);

/** Frei erfundene Marken, damit niemand Vorwissen über echte Marken mitbringt. */
export const MARKEN = Object.freeze(['Alpenfink', 'Feldkind', 'Nordlauf', 'Pacevo', 'Trailwerk']);

/**
 * Anzeigename zu einem Kategorie-Schlüssel, z. B. „rucksaecke“ → „Rucksäcke“.
 * @param {string} schluessel
 * @returns {string | undefined}
 */
export function kategorieName(schluessel) {
  return KATEGORIEN.find((k) => k.schluessel === schluessel)?.name;
}
