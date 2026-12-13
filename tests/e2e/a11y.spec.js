import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { SEITEN, UNBEKANNT } from './seiten.js';

// axe und die Messung der Seitenbreite brauchen JavaScript im Browser.
test.skip(({ javaScriptEnabled }) => !javaScriptEnabled, 'braucht JavaScript für die Prüfung');

// Zusätzlich Zustände der Produktliste (#9): gefiltert mit aktiven Filtern und leer.
const ZUSTAENDE = [
  '/produkte?kategorie=laufschuhe&groesse=43&farbe=blau&preis_max=90&bewertung_min=4&verfuegbar=1&sort=preis_aufsteigend',
  '/produkte?kategorie=jacken&preis_max=1',
];

for (const pfad of [...SEITEN.map((s) => s.pfad), UNBEKANNT[0], ...ZUSTAENDE]) {
  test(`axe findet keine Verstöße auf ${pfad}`, async ({ page }) => {
    await page.goto(pfad);
    const ergebnis = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    expect(ergebnis.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test(`bei 360 px kein horizontales Scrollen auf ${pfad}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(pfad);
    const breite = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(breite).toBeLessThanOrEqual(360);
  });
}
