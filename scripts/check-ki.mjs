// KI-Sicht-Check: ruft die Seiten ohne JavaScript ab (wie ChatGPT oder Claude im Chat)
// und prüft, dass die Kerninhalte im HTML stehen.
//
//   npm run check:ki                       startet selbst einen lokalen Server und beendet ihn
//   npm run check:ki -- https://…          prüft eine laufende Instanz, z. B. die Vercel-Vorschau

import { fileURLToPath } from 'node:url';
import { pruefeRobots, pruefeSeite } from './check-ki/pruefungen.mjs';
import { SEITEN } from './check-ki/seiten.mjs';

const PORT = 4322;
const projektordner = fileURLToPath(new URL('..', import.meta.url));

async function abrufen(basis, pfad) {
  const antwort = await fetch(new URL(pfad, basis), {
    redirect: 'manual',
    headers: { 'User-Agent': 'check-ki (ohne JavaScript)', Accept: 'text/html,text/plain' },
  });
  return { status: antwort.status, text: await antwort.text() };
}

async function pruefen(basis) {
  let fehler = 0;
  console.log(`KI-Sicht-Check gegen ${basis}\n`);

  for (const seite of SEITEN) {
    const { status, text } = await abrufen(basis, seite.pfad);
    const maengel = pruefeSeite(text, { status, ...seite });
    ausgeben(seite.pfad, status, maengel);
    fehler += maengel.length;
  }

  const robots = await abrufen(basis, '/robots.txt');
  const robotsMaengel = pruefeRobots(robots.text, robots.status);
  ausgeben('/robots.txt', robots.status, robotsMaengel);
  fehler += robotsMaengel.length;

  return fehler;
}

function ausgeben(pfad, status, maengel) {
  if (maengel.length === 0) {
    console.log(`  ok    ${status}  ${pfad}`);
    return;
  }
  console.log(`  FEHLER ${status} ${pfad}`);
  for (const mangel of maengel) console.log(`          - ${mangel}`);
}

async function main() {
  const url = process.argv[2];
  if (url) return pruefen(url);

  const { dev } = await import('astro');
  const server = await dev({ root: projektordner, server: { port: PORT }, logLevel: 'error' });
  try {
    return await pruefen(`http://localhost:${server.address.port}`);
  } finally {
    await server.stop();
  }
}

try {
  const fehler = await main();
  if (fehler > 0) {
    console.error(`\n${fehler} Mangel/Mängel gefunden.`);
    process.exitCode = 1;
  } else {
    console.log('\nAlle Kerninhalte stehen im HTML.');
  }
} catch (err) {
  console.error('KI-Sicht-Check abgebrochen:', err);
  process.exitCode = 1;
}
