// Schreibt supabase/seed.sql neu aus supabase/seed/produkte.mjs.
//
//   npm run db:seed-sql

import { writeFile } from 'node:fs/promises';
import { PRODUKTE } from '../supabase/seed/produkte.mjs';
import { seedSql } from './seed/sql.mjs';

const ziel = new URL('../supabase/seed.sql', import.meta.url);
await writeFile(ziel, seedSql(PRODUKTE), 'utf8');

const varianten = PRODUKTE.reduce((summe, p) => summe + p.varianten.length, 0);
console.log(`supabase/seed.sql geschrieben: ${PRODUKTE.length} Produkte, ${varianten} Varianten.`);
