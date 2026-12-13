import { describe, expect, it } from 'vitest';
import { pruefeRobots, pruefeSeite, sichtbarerText } from './pruefungen.mjs';

const gut = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="robots" content="noindex" />
    <title>Warenkorb – Prototyp-Shop</title>
    <script type="module">document.title = 'x';</script>
  </head>
  <body>
    <a class="skip-link" href="#inhalt">Zum Inhalt springen</a>
    <header>
      <nav aria-label="Hauptnavigation"><a href="/">Startseite</a></nav>
      <form role="search" action="/produkte" method="get">
        <label for="q">Produkte suchen</label>
        <input id="q" type="search" name="q" />
        <button type="submit">Suchen</button>
      </form>
    </header>
    <main id="inhalt" tabindex="-1"><h1>Warenkorb</h1><p>Ihr Warenkorb ist leer.</p></main>
    <footer><p>Prototyp für eine Studienarbeit, keine echten Bestellungen.</p></footer>
  </body>
</html>`;

describe('pruefeSeite', () => {
  it('meldet für eine vollständige Seite keine Mängel', () => {
    expect(pruefeSeite(gut, { status: 200, texte: ['Ihr Warenkorb ist leer'] })).toEqual([]);
  });

  it('meldet einen falschen HTTP-Status', () => {
    expect(pruefeSeite(gut, { status: 200, erwarteterStatus: 404 })).toContain(
      'HTTP-Status 200, erwartet 404',
    );
  });

  it('meldet zwei h1', () => {
    const html = gut.replace('<p>Ihr', '<h1>Noch eine</h1><p>Ihr');
    expect(pruefeSeite(html, { status: 200 })).toContain('genau eine <h1> erwartet, gefunden: 2');
  });

  it('meldet fehlendes lang="de"', () => {
    const html = gut.replace('<html lang="de">', '<html>');
    expect(pruefeSeite(html, { status: 200 })).toContain('<html lang="de"> fehlt');
  });

  it('meldet fehlendes noindex', () => {
    const html = gut.replace('<meta name="robots" content="noindex" />', '');
    expect(pruefeSeite(html, { status: 200 })).toContain(
      '<meta name="robots" content="noindex"> fehlt',
    );
  });

  it('meldet fehlende Landmarks', () => {
    const html = gut.replace(/<\/?footer>/g, '').replace(/<\/?nav[^>]*>/g, '');
    const maengel = pruefeSeite(html, { status: 200 });
    expect(maengel).toContain('Landmark <footer> fehlt');
    expect(maengel).toContain('Landmark <nav> fehlt');
  });

  it('meldet einen Skip-Link ohne passendes Ziel', () => {
    const html = gut.replace('id="inhalt"', 'id="anderes"');
    expect(pruefeSeite(html, { status: 200 })).toContain(
      'Skip-Link zeigt auf #inhalt, aber <main> hat diese id nicht',
    );
  });

  it('meldet ein Suchformular mit POST', () => {
    const html = gut.replace('method="get"', 'method="post"');
    expect(pruefeSeite(html, { status: 200 })).toContain(
      'Suchformular mit method="get" und Feld name="q" fehlt',
    );
  });

  it('meldet fehlenden Footer-Hinweis', () => {
    const html = gut.replace('Prototyp für eine Studienarbeit', 'Impressum');
    expect(pruefeSeite(html, { status: 200 }).join()).toMatch(/Footer-Hinweis/);
  });

  it('erkennt Inhalte, die nur per JavaScript entstehen würden, nicht als vorhanden', () => {
    const html = gut.replace(
      '<script type="module">',
      '<script type="module">document.body.append("Laufschuh X");',
    );
    expect(pruefeSeite(html, { status: 200, texte: ['Laufschuh X'] })).toContain(
      'Text „Laufschuh X“ steht nicht im HTML',
    );
  });

  it('meldet Texte, die nicht im HTML stehen dürfen', () => {
    expect(pruefeSeite(gut, { status: 200, nichtTexte: ['Warenkorb ist leer'] })).toContain(
      'Text „Warenkorb ist leer“ steht im HTML, sollte aber fehlen',
    );
    expect(pruefeSeite(gut, { status: 200, nichtTexte: ['Laufschuh X'] })).toEqual([]);
  });
});

describe('sichtbarerText', () => {
  it('entfernt Tags, Skripte und löst Entities auf', () => {
    expect(sichtbarerText('<p>A &amp; B</p><script>x()</script><style>p{}</style>')).toBe('A & B');
  });
});

describe('pruefeRobots', () => {
  it('akzeptiert Allow: /', () => {
    expect(pruefeRobots('User-agent: *\nAllow: /\n', 200)).toEqual([]);
  });

  it('akzeptiert die Sperre einzelner Pfade', () => {
    expect(pruefeRobots('User-agent: *\nDisallow: /intern/\n', 200)).toEqual([]);
  });

  it('meldet die Sperre der ganzen Seite', () => {
    expect(pruefeRobots('User-agent: GPTBot\nDisallow: /\n', 200)).toHaveLength(1);
  });

  it('ignoriert Kommentare', () => {
    expect(pruefeRobots('# Disallow: /\nUser-agent: *\nAllow: /', 200)).toEqual([]);
  });

  it('meldet einen falschen Status', () => {
    expect(pruefeRobots('', 404)).toEqual(['robots.txt: HTTP-Status 404, erwartet 200']);
  });
});
