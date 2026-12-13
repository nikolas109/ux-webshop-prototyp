// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Server-Rendering: Jede Seite kommt fertig als HTML vom Server,
// damit Menschen und KI (ohne JavaScript) denselben Inhalt sehen.
export default defineConfig({
  output: 'server',
  adapter: vercel(),
  devToolbar: { enabled: false },
  server: { port: 4321 },
});
