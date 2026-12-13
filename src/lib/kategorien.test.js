import { describe, expect, it } from 'vitest';
import { KATEGORIEN, MARKEN, kategorieName } from './kategorien.js';

describe('Kategorien', () => {
  it('hat die sechs Kategorien mit URL-tauglichen Schlüsseln', () => {
    expect(KATEGORIEN.map((k) => k.name)).toEqual([
      'Laufschuhe',
      'Wanderschuhe',
      'Jacken',
      'Funktionsshirts',
      'Rucksäcke',
      'Zubehör',
    ]);
    for (const { schluessel } of KATEGORIEN) expect(schluessel).toMatch(/^[a-z]+$/);
  });

  it('stimmt mit dem Check-Constraint der Migration überein', async () => {
    const { readFileSync } = await import('node:fs');
    const migration = readFileSync(
      new URL('../../supabase/migrations/20261214000000_schema.sql', import.meta.url),
      'utf8',
    );
    const liste = KATEGORIEN.map((k) => `'${k.schluessel}'`).join(', ');
    expect(migration).toContain(`kategorie in (${liste})`);
  });

  it('liefert den Anzeigenamen zum Schlüssel', () => {
    expect(kategorieName('rucksaecke')).toBe('Rucksäcke');
    expect(kategorieName('zubehoer')).toBe('Zubehör');
    expect(kategorieName('gibt-es-nicht')).toBeUndefined();
  });

  it('hat fünf frei erfundene Marken', () => {
    expect(MARKEN).toEqual(['Alpenfink', 'Feldkind', 'Nordlauf', 'Pacevo', 'Trailwerk']);
  });
});
