// @ts-check
import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';

// Server-Rendering: Jede Seite kommt fertig als HTML vom Server,
// damit Menschen und KI (ohne JavaScript) denselben Inhalt sehen.
export default defineConfig({
  output: 'server',
  adapter: vercel(),
  devToolbar: { enabled: false },
  server: { port: 4321 },
  env: {
    // Nur serverseitig und zur Laufzeit gelesen (src/lib/db.js). Optional, damit Build und
    // Seiten ohne Datenbank laufen; fehlen sie, wirft db() DatenbankNichtKonfiguriert.
    schema: {
      SUPABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      SUPABASE_ANON_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
