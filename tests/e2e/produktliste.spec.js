// Produktliste mit Filtern und Sortierung (#9). Läuft mit und ohne JavaScript
// (playwright.config.js) gegen die eingerichtete Supabase-Datenbank mit dem festen Seed.
import { expect, test } from '@playwright/test';
import { PRODUKTE } from '../../supabase/seed/produkte.mjs';

const A2 =
  '/produkte?kategorie=laufschuhe&groesse=43&farbe=blau&preis_max=90&bewertung_min=4&verfuegbar=1&sort=preis_aufsteigend';

const ergebnis = (page) => page.getByRole('region', { name: /Produkte?$/ });
const karten = (page) => page.locator('.karten > li');

test('A2: Filter über das Formular finden Swift Run 2 als günstigstes Paar', async ({ page }) => {
  await page.goto('/produkte');
  await page.getByLabel('Kategorie').selectOption({ label: 'Laufschuhe' });
  await page.getByLabel('Größe').selectOption({ label: '43' });
  await page.getByLabel('Farbe').selectOption({ label: 'Blau' });
  await page.getByLabel('Preis bis').fill('90');
  await page.getByLabel('Mindestens 4 Sterne').check();
  await page.getByLabel('Nur verfügbare Produkte').check();
  await page.getByLabel('Sortierung', { exact: true }).selectOption({ label: 'Preis aufsteigend' });
  await page.getByRole('button', { name: 'Filter anwenden' }).click();

  await expect(page).toHaveURL(/kategorie=laufschuhe/);
  const url = new URL(page.url());
  expect(Object.fromEntries([...url.searchParams].filter(([, wert]) => wert !== ''))).toEqual({
    kategorie: 'laufschuhe',
    groesse: '43',
    farbe: 'blau',
    preis_max: '90',
    bewertung_min: '4',
    verfuegbar: '1',
    sort: 'preis_aufsteigend',
  });

  await expect(page.getByRole('heading', { level: 2, name: '2 Produkte' })).toBeVisible();
  await expect(karten(page)).toHaveCount(2);
  await expect(karten(page).getByRole('heading', { level: 3 })).toHaveText([
    'Pacevo Swift Run 2',
    'Trailwerk Road Pro',
  ]);
  await expect(page.getByText('Nordlauf Tempo Lite')).toHaveCount(0);
});

test('Produktkarte zeigt Bild, Name mit Link, Preis, Bewertung und Verfügbarkeit', async ({
  page,
}) => {
  await page.goto(A2);
  const karte = karten(page).first();
  await expect(karte.getByRole('img')).toHaveAttribute(
    'alt',
    'Symbolbild Laufschuh für Pacevo Swift Run 2',
  );
  await expect(karte.getByRole('link', { name: 'Pacevo Swift Run 2' })).toHaveAttribute(
    'href',
    '/produkt/pacevo-swift-run-2',
  );
  await expect(karte).toContainText(/79,95\s€/);
  await expect(karte).toContainText('4,3 von 5 Sternen (186 Bewertungen)');
  await expect(karte).toContainText('Verfügbar');

  await page.goto('/produkte?q=Fluggang');
  await expect(karten(page).first()).toContainText('Ausverkauft');
});

test('Formular ist mit den Werten aus der URL vorbelegt', async ({ page }) => {
  await page.goto(A2);
  await expect(page.getByLabel('Kategorie')).toHaveValue('laufschuhe');
  await expect(page.getByLabel('Größe')).toHaveValue('43');
  await expect(page.getByLabel('Farbe')).toHaveValue('blau');
  await expect(page.getByLabel('Preis bis')).toHaveValue('90');
  await expect(page.getByLabel('Preis von')).toHaveValue('');
  await expect(page.getByLabel('Mindestens 4 Sterne')).toBeChecked();
  await expect(page.getByLabel('Nur verfügbare Produkte')).toBeChecked();
  await expect(page.getByLabel('Sortierung', { exact: true })).toHaveValue('preis_aufsteigend');
});

test('aktive Filter lassen sich einzeln entfernen', async ({ page }) => {
  await page.goto(A2);
  const aktive = page.getByRole('list', { name: 'Aktive Filter:' });
  await expect(aktive.getByRole('link')).toHaveText([
    'Kategorie: Laufschuhe entfernen',
    'Größe: 43 entfernen',
    'Farbe: Blau entfernen',
    /^Preis bis 90,00\s€ entfernen$/,
    'Mindestens 4 Sterne entfernen',
    'Nur verfügbare Produkte entfernen',
  ]);

  await aktive.getByRole('link', { name: 'Farbe: Blau entfernen' }).click();
  await expect(page).toHaveURL(
    '/produkte?kategorie=laufschuhe&groesse=43&preis_max=90&bewertung_min=4&verfuegbar=1&sort=preis_aufsteigend',
  );
  // Rot in 43 ist lieferbar
  await expect(karten(page).getByRole('link', { name: 'Nordlauf Tempo Lite' })).toBeVisible();
  await expect(page.getByLabel('Farbe')).toHaveValue('');
});

test('„Alle Filter zurücksetzen“ entfernt alle Filter und behält die Sortierung', async ({
  page,
}) => {
  await page.goto(A2);
  await page.getByRole('link', { name: 'Alle Filter zurücksetzen' }).click();
  await expect(page).toHaveURL('/produkte?sort=preis_aufsteigend');
  await expect(
    page.getByRole('heading', { level: 2, name: `${PRODUKTE.length} Produkte` }),
  ).toBeVisible();
  await expect(page.getByRole('list', { name: 'Aktive Filter:' })).toHaveCount(0);
});

test('Suchbegriff bleibt beim Filtern erhalten', async ({ page }) => {
  await page.goto('/produkte?q=Laufschuh');
  await expect(page.getByLabel('Sortierung', { exact: true })).toHaveValue('relevanz');
  await page.getByLabel('Farbe').selectOption({ label: 'Rot' });
  await page.getByRole('button', { name: 'Filter anwenden' }).click();
  await expect(page).toHaveURL(/q=Laufschuh/);
  await expect(page).toHaveURL(/farbe=rot/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Suchergebnisse für „Laufschuh“',
  );
});

test('Relevanz gibt es nur mit Suchbegriff, sonst ist Neuheit der Standard', async ({ page }) => {
  await page.goto('/produkte');
  const sortierung = page.getByLabel('Sortierung', { exact: true });
  await expect(sortierung).toHaveValue('neuheit');
  await expect(sortierung.locator('option')).toHaveText([
    'Neueste zuerst',
    'Preis aufsteigend',
    'Preis absteigend',
    'Beste Bewertung',
  ]);
});

test('ungültige Parameter werden ignoriert', async ({ page }) => {
  const antwort = await page.goto(
    '/produkte?preis_max=abc&preis_min=-5&seite=x&farbe=lila&groesse=99&sort=zufall&bewertung_min=9&verfuegbar=vielleicht',
  );
  expect(antwort?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { level: 2, name: `${PRODUKTE.length} Produkte` }),
  ).toBeVisible();
  await expect(page.getByRole('list', { name: 'Aktive Filter:' })).toHaveCount(0);
  await expect(karten(page)).toHaveCount(24);
});

test('leerer Zustand mit Hinweis und Link zum Zurücksetzen', async ({ page }) => {
  await page.goto('/produkte?kategorie=jacken&preis_max=1');
  await expect(page.getByRole('heading', { level: 2, name: '0 Produkte' })).toBeVisible();
  await expect(page.getByText('Keine Produkte gefunden.')).toBeVisible();
  await expect(karten(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Alle Filter zurücksetzen' }).first().click();
  await expect(page).toHaveURL('/produkte');
  await expect(ergebnis(page)).toContainText(`${PRODUKTE.length} Produkte`);
});
