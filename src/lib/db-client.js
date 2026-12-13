// Fabrik für den Supabase-Client, ohne Zugriff auf Umgebungsvariablen (deshalb testbar).
// In Seiten und Endpunkten stattdessen db() aus ./db.js verwenden.

import { createClient } from '@supabase/supabase-js';

/** Zugangsdaten fehlen. Seiten antworten darauf mit 503 (#15). */
export class DatenbankNichtKonfiguriert extends Error {
  constructor() {
    super('Datenbank nicht konfiguriert: SUPABASE_URL und SUPABASE_ANON_KEY fehlen.');
    this.name = 'DatenbankNichtKonfiguriert';
  }
}

/**
 * Supabase-Client mit dem Anon-Key. Keine Sitzung, kein Token-Refresh: Der Shop kennt
 * keine Anmeldung und liest nur, was Row Level Security für die Rolle anon erlaubt.
 * @param {string | undefined} url
 * @param {string | undefined} anonKey
 */
export function erstelleClient(url, anonKey) {
  if (!url || !anonKey) throw new DatenbankNichtKonfiguriert();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
