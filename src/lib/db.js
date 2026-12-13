// Zugriff auf die Supabase-Datenbank, nur serverseitig.
//
// Zugangsdaten kommen aus SUPABASE_URL und SUPABASE_ANON_KEY (astro.config.mjs → env.schema).
// astro:env/server liest sie zur Laufzeit und bricht den Build ab, wenn ein Client-Skript
// dieses Modul einbindet. So landen sie weder im Browser noch fest im Build.
//
//   import { db } from '../lib/db.js';
//   const { data, error } = await db().from('products_mit_verfuegbarkeit').select('*');

import { SUPABASE_ANON_KEY, SUPABASE_URL } from 'astro:env/server';
import { erstelleClient } from './db-client.js';

export { DatenbankNichtKonfiguriert } from './db-client.js';

/** @type {ReturnType<typeof erstelleClient> | undefined} */
let client;

/**
 * Supabase-Client, beim ersten Aufruf angelegt.
 * Wirft DatenbankNichtKonfiguriert, wenn die Zugangsdaten fehlen.
 */
export function db() {
  client ??= erstelleClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}
