// Prüfregeln für den KI-Sicht-Check (npm run check:ki).
// Reine Funktionen auf dem rohen HTML, so wie ChatGPT oder Claude es im Chat
// ohne JavaScript sehen. Jede Funktion gibt eine Liste von Mängeln zurück;
// eine leere Liste heißt: alles in Ordnung.

import { FOOTER_HINWEIS } from '../../src/lib/seite.js';

/** Entfernt Skripte, Styles und Kommentare, damit nur sichtbares Markup geprüft wird. */
export function ohneSkripteUndStyles(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
}

function anzahl(html, regex) {
  return (html.match(regex) ?? []).length;
}

/** Text ohne Tags, mit zusammengefassten Leerzeichen und einfachen Entities aufgelöst. */
export function sichtbarerText(html) {
  return ohneSkripteUndStyles(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Prüft eine Seite auf die Kerninhalte des gemeinsamen Layouts.
 * @param {string} html rohes HTML der Antwort
 * @param {{ status: number, erwarteterStatus?: number, texte?: string[], nichtTexte?: string[] }} optionen
 *   texte: müssen im sichtbaren Text stehen; nichtTexte: dürfen nicht darin stehen
 * @returns {string[]} Mängel
 */
export function pruefeSeite(html, { status, erwarteterStatus = 200, texte = [], nichtTexte = [] }) {
  const maengel = [];
  const markup = ohneSkripteUndStyles(html);
  const text = sichtbarerText(html);

  if (status !== erwarteterStatus) {
    maengel.push(`HTTP-Status ${status}, erwartet ${erwarteterStatus}`);
  }
  if (!/<html\b[^>]*\blang=["']?de["'\s>]/i.test(markup)) {
    maengel.push('<html lang="de"> fehlt');
  }
  const titel = markup.match(/<title>([\s\S]*?)<\/title>/i);
  if (!titel || !titel[1].trim()) {
    maengel.push('<title> fehlt oder ist leer');
  }
  if (!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(markup)) {
    maengel.push('<meta name="robots" content="noindex"> fehlt');
  }

  const h1 = anzahl(markup, /<h1[\s>]/gi);
  if (h1 !== 1) {
    maengel.push(`genau eine <h1> erwartet, gefunden: ${h1}`);
  }

  for (const landmark of ['header', 'nav', 'footer']) {
    if (anzahl(markup, new RegExp(`<${landmark}[\\s>]`, 'gi')) < 1) {
      maengel.push(`Landmark <${landmark}> fehlt`);
    }
  }
  const mains = anzahl(markup, /<main[\s>]/gi);
  if (mains !== 1) {
    maengel.push(`genau ein <main> erwartet, gefunden: ${mains}`);
  }

  const skipLink = markup.match(/<a\b[^>]*href=["']#([\w-]+)["'][^>]*>/i);
  if (!skipLink) {
    maengel.push('Skip-Link fehlt');
  } else if (!new RegExp(`<main\\b[^>]*id=["']${skipLink[1]}["']`, 'i').test(markup)) {
    maengel.push(`Skip-Link zeigt auf #${skipLink[1]}, aber <main> hat diese id nicht`);
  }

  const suchformular = markup.match(/<form\b[^>]*>[\s\S]*?<\/form>/gi)?.find((form) => {
    return /method=["']?get/i.test(form) && /<input\b[^>]*name=["']q["']/i.test(form);
  });
  if (!suchformular) {
    maengel.push('Suchformular mit method="get" und Feld name="q" fehlt');
  }

  if (!text.includes(FOOTER_HINWEIS)) {
    maengel.push(`Footer-Hinweis „${FOOTER_HINWEIS}“ fehlt`);
  }

  for (const erwartet of texte) {
    if (!text.includes(erwartet)) {
      maengel.push(`Text „${erwartet}“ steht nicht im HTML`);
    }
  }

  for (const verboten of nichtTexte) {
    if (text.includes(verboten)) {
      maengel.push(`Text „${verboten}“ steht im HTML, sollte aber fehlen`);
    }
  }

  return maengel;
}

/**
 * Prüft, dass robots.txt den Abruf nicht sperrt.
 * @param {string} inhalt
 * @param {number} status
 * @returns {string[]} Mängel
 */
export function pruefeRobots(inhalt, status) {
  const maengel = [];
  if (status !== 200) {
    maengel.push(`robots.txt: HTTP-Status ${status}, erwartet 200`);
  }
  const sperrt = inhalt
    .split(/\r?\n/)
    .map((zeile) => zeile.replace(/#.*/, '').trim())
    .some((zeile) => /^disallow:\s*\/\s*$/i.test(zeile));
  if (sperrt) {
    maengel.push('robots.txt sperrt die ganze Seite (Disallow: /)');
  }
  return maengel;
}
