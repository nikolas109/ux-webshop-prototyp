import { expect, test } from '@playwright/test';
import { FOOTER_HINWEIS as FOOTER } from '../../src/lib/seite.js';
import { SEITEN, UNBEKANNT } from './seiten.js';

for (const { pfad, h1 } of SEITEN) {
  test.describe(`Seite ${pfad}`, () => {
    test('liefert 200 und das gemeinsame Layout', async ({ page }) => {
      const antwort = await page.goto(pfad);
      expect(antwort?.status()).toBe(200);

      await expect(page.locator('html')).toHaveAttribute('lang', 'de');
      await expect(page).toHaveTitle(/Prototyp-Shop/);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');

      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);

      await expect(page.getByRole('banner')).toHaveCount(1);
      await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('contentinfo')).toContainText(FOOTER);

      await expect(page.getByRole('link', { name: 'Prototyp-Shop', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Warenkorb (0 Artikel)' })).toBeVisible();
      await expect(page.getByRole('searchbox', { name: 'Produkte suchen' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Suchen' })).toBeVisible();
    });
  });
}

test('Titel unterscheiden sich je Seite', async ({ page }) => {
  const titel = new Set();
  for (const { pfad } of SEITEN) {
    await page.goto(pfad);
    titel.add(await page.title());
  }
  expect(titel.size).toBe(SEITEN.length);
});

test('Skip-Link ist das erste fokussierbare Element und springt zum Inhalt', async ({ page }) => {
  await page.goto('/produkte');
  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Zum Inhalt springen' });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#inhalt$/);
  await expect(page.getByRole('main')).toBeFocused();
});

test('Navigation führt zu den Seiten und markiert die aktuelle', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });

  await nav.getByRole('link', { name: 'Alle Produkte' }).click();
  await expect(page).toHaveURL('/produkte');
  await expect(nav.getByRole('link', { name: 'Alle Produkte' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await nav.getByRole('link', { name: 'Warenkorb (0 Artikel)' }).click();
  await expect(page).toHaveURL('/warenkorb');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Warenkorb');
});

test('Suche schickt den Begriff per GET an /produkte', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Produkte suchen' }).fill('Laufschuh');
  await page.getByRole('button', { name: 'Suchen' }).click();

  await expect(page).toHaveURL('/produkte?q=Laufschuh');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Suchergebnisse für „Laufschuh“',
  );
  await expect(page.getByRole('searchbox', { name: 'Produkte suchen' })).toHaveValue('Laufschuh');
});

for (const pfad of UNBEKANNT) {
  test(`unbekannte Adresse ${pfad} liefert 404 mit eigener Fehlerseite`, async ({ page }) => {
    const antwort = await page.goto(pfad);
    expect(antwort?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seite nicht gefunden');
    await expect(page.getByRole('main')).toContainText(`Die Adresse ${pfad} gibt es`);
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Zur Startseite' }),
    ).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText(FOOTER);
  });
}

test('robots.txt erlaubt den Abruf', async ({ request }) => {
  const antwort = await request.get('/robots.txt');
  expect(antwort.status()).toBe(200);
  const text = await antwort.text();
  expect(text).toMatch(/Allow: \//);
  expect(text).not.toMatch(/^\s*Disallow:\s*\/\s*$/m);
});
