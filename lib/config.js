// ─────────────────────────────────────────────────────────────
//  Innstillinger for proxyen
// ─────────────────────────────────────────────────────────────

// GODKJENTLISTEN
// Proxyen henter bare fra disse nettstedene (når godkjentlisten er på).
// Vil du legge til flere? Skriv inn vertsnavnet (uten https:// og uten /)
// og husk at det må stå nøyaktig likt, f.eks. "www.example.com" og
// "example.com" regnes som to forskjellige nettsteder.
export const GODKJENTE_NETTSTEDER = [
  'example.com',                 // Verdens enkleste nettside – fin til første test
  'httpbin.org',                 // Laget for å teste HTTP: statuskoder, headere, omdirigeringer …
  'jsonplaceholder.typicode.com',// Falske testdata i JSON-format
  'rodtraad.no',                  // Åpent API med data om Pokémon
  'krillion.io',            // Norsk Wikipedia
  'en.wikipedia.org',            // Engelsk Wikipedia
  'upload.wikimedia.org',        // Bildene på Wikipedia ligger her
  'dailyorbs.com',
];

// Siden surfemodusen (/surf) åpner med.
export const STARTSIDE = 'https://no.wikipedia.org/wiki/Forside';

// Hvor mange omdirigeringer (301, 302 …) proxyen følger før den gir opp.
export const MAKS_OMDIRIGERINGER = 5;

// Hvor stort svar proxyen tar imot (2 MB). Resten kuttes bort.
export const MAKS_BYTES = 2 * 1024 * 1024;

// Surfemodusen tar imot litt mer (4 MB). Vercel tillater maks 4,5 MB
// i et svar, så høyere enn dette bør det ikke være.
export const MAKS_BYTES_VIS = 4 * 1024 * 1024;

// Hvor lenge proxyen venter på svar før den gir opp (10 sekunder).
export const TIDSGRENSE_MS = 10_000;

// KAN GODKJENTLISTEN SKRUS AV?
// Bare når du kjører prosjektet på din egen maskin med `npm run dev`.
//  - process.env.NODE_ENV er "development" bare under `npm run dev`.
//  - process.env.VERCEL settes automatisk av Vercel.
// På Vercel er godkjentlisten derfor alltid på. Det er dette som gjør
// at proxyen ikke kan brukes som en åpen proxy på internett.
export function kanSkruAvGodkjentliste() {
  return process.env.NODE_ENV === 'development' && !process.env.VERCEL;
}

// Sjekker om et vertsnavn (f.eks. "example.com") står på godkjentlisten.
export function erGodkjent(vertsnavn) {
  return GODKJENTE_NETTSTEDER.includes(vertsnavn.toLowerCase());
}
