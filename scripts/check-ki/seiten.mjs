// Seiten, die der KI-Sicht-Check abruft. Neue Seiten oder Kerninhalte hier ergänzen.
// texte: Inhalte, die ohne JavaScript im HTML stehen müssen.

export const SEITEN = [
  { pfad: '/', texte: ['Willkommen im Prototyp-Shop'] },
  { pfad: '/produkte', texte: ['Alle Produkte'] },
  { pfad: '/produkte?q=Laufschuh', texte: ['Suchergebnisse für „Laufschuh“'] },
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
