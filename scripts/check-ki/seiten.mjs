// Seiten, die der KI-Sicht-Check abruft. Neue Seiten oder Kerninhalte hier ergänzen.
// texte: Inhalte, die ohne JavaScript im HTML stehen müssen; nichtTexte: dürfen nicht darin stehen.
// Die Produktliste braucht die eingerichtete Datenbank mit dem festen Seed (README).

import { PRODUKTE } from '../../supabase/seed/produkte.mjs';

export const SEITEN = [
  { pfad: '/', texte: ['Willkommen im Prototyp-Shop'] },
  {
    pfad: '/produkte',
    texte: [
      'Alle Produkte',
      `${PRODUKTE.length} Produkte`,
      `Angezeigt: Produkte 1–24 von ${PRODUKTE.length}`,
      'Filter anwenden',
      'Preis in Euro',
      'Mindestbewertung',
    ],
  },
  {
    pfad: '/produkte?q=Laufschuh',
    texte: ['Suchergebnisse für „Laufschuh“', 'Suchbegriff: „Laufschuh“ entfernen'],
  },
  {
    // Testaufgabe A2 im Chat-Modus: Filter direkt über die URL
    pfad: '/produkte?kategorie=laufschuhe&farbe=blau&groesse=43&verfuegbar=1&preis_max=90&bewertung_min=4&sort=preis_aufsteigend',
    texte: [
      '2 Produkte',
      'Pacevo Swift Run 2',
      '79,95 €',
      '4,3 von 5 Sternen (186 Bewertungen)',
      'Trailwerk Road Pro',
      'Farbe: Blau entfernen',
      'Alle Filter zurücksetzen',
    ],
    nichtTexte: ['Nordlauf Tempo Lite'],
  },
  {
    pfad: '/produkte?preis_max=abc&seite=x&farbe=lila&sort=zufall',
    texte: ['Alle Produkte', `${PRODUKTE.length} Produkte`],
    nichtTexte: ['Aktive Filter'],
  },
  {
    pfad: '/produkte?kategorie=jacken&preis_max=1',
    texte: ['0 Produkte', 'Keine Produkte gefunden', 'Alle Filter zurücksetzen'],
  },
  { pfad: '/warenkorb', texte: ['Warenkorb (0 Artikel)', 'Ihr Warenkorb ist leer'] },
  { pfad: '/kasse', texte: ['Kasse'] },
  {
    pfad: '/produkt/gibt-es-nicht',
    erwarteterStatus: 404,
    texte: ['Seite nicht gefunden', 'Die Adresse /produkt/gibt-es-nicht gibt es'],
  },
  {
    pfad: '/bestaetigung/gibt-es-nicht',
    erwarteterStatus: 404,
    texte: ['Seite nicht gefunden', 'Die Adresse /bestaetigung/gibt-es-nicht gibt es'],
  },
  {
    pfad: '/gibt-es-nicht',
    erwarteterStatus: 404,
    texte: ['Seite nicht gefunden', 'Die Adresse /gibt-es-nicht gibt es'],
  },
];
