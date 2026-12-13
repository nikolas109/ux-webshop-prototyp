import { describe, expect, it } from 'vitest';
import { DatenbankNichtKonfiguriert, erstelleClient } from './db-client.js';

describe('erstelleClient', () => {
  it('wirft DatenbankNichtKonfiguriert, wenn URL oder Key fehlen', () => {
    expect(() => erstelleClient(undefined, 'key')).toThrow(DatenbankNichtKonfiguriert);
    expect(() => erstelleClient('https://beispiel.supabase.co', undefined)).toThrow(
      DatenbankNichtKonfiguriert,
    );
    expect(() => erstelleClient('', '')).toThrow(DatenbankNichtKonfiguriert);
  });

  it('nennt die fehlenden Variablen, aber keine Werte', () => {
    try {
      erstelleClient('https://beispiel.supabase.co', '');
      expect.unreachable();
    } catch (fehler) {
      expect(fehler.name).toBe('DatenbankNichtKonfiguriert');
      expect(fehler.message).toContain('SUPABASE_URL');
      expect(fehler.message).not.toContain('beispiel');
    }
  });

  it('legt mit URL und Key einen Client an, ohne eine Verbindung aufzubauen', () => {
    const client = erstelleClient('https://beispiel.supabase.co', 'anon-key');
    expect(typeof client.from).toBe('function');
  });
});
