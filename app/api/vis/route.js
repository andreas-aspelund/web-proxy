// ─────────────────────────────────────────────────────────────
//  SURFEPROXYEN  (kjører på serveren)
//
//  Nettleseren spør:   /api/vis?url=https://no.wikipedia.org/wiki/Oslo
//  Proxyen gjør:       1) henter siden (lib/hent.js – samme kode og
//                         samme godkjentliste som læringsproxyen).
//                         Omdirigeringer sendes videre til nettleseren.
//                      2) skriver om alle adresser i siden så de går
//                         gjennom proxyen (lib/omskriv.js)
//                      3) sender den ferdige siden til nettleseren
//
//  Bilder, stilark (CSS) og skrifttyper går også gjennom her.
// ─────────────────────────────────────────────────────────────

import { MAKS_BYTES_VIS } from '../../../lib/config';
import { brukGodkjentliste, hent, tolkAdresse } from '../../../lib/hent';
import { omskrivCss, omskrivHtml } from '../../../lib/omskriv';
import { baOmListeAv, finnEkteAdresse, lagProxyUrl } from '../../../lib/proxyUrl';

export const dynamic = 'force-dynamic';

// Sikkerhetsregler som sendes med HVERT svar fra surfeproxyen.
// Content-Security-Policy forteller nettleseren:
//  - script-src 'none':      kjør aldri JavaScript (selv om vi skulle
//                            ha glemt å fjerne noe)
//  - object-src 'none':      ingen gamle programtillegg (Flash o.l.)
//  - form-action 'self':     skjemaer kan bare sendes til proxyen
//  - frame-ancestors 'self': siden kan bare vises inni din egen side
const SIKKERHETSHEADERE = {
  'Content-Security-Policy':
    "script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export async function GET(request) {
  // ── 1. Hvilken adresse skal hentes? ─────────────────────────
  const adresse = finnEkteAdresse(request.nextUrl.pathname + request.nextUrl.search);
  const { url, feil, status } = tolkAdresse(adresse);
  if (feil) return feilside(feil, status);

  const godkjentlistePå = brukGodkjentliste(baOmListeAv(request.nextUrl.search));
  const listeAv = !godkjentlistePå;

  // ── 2. Hent ─────────────────────────────────────────────────
  const resultat = await hent(url, { godkjentlistePå, maksBytes: MAKS_BYTES_VIS, følgOmdirigeringer: false });
  if (resultat.feil) return feilside(resultat.feil, resultat.status, resultat.blokkertUrl);

  // Omdirigering? Da sender vi nettleseren videre til proxy-adressen for
  // den nye siden. Slik vet nettleseren (og adressefeltet) hvor du er.
  // Den nye adressen sjekkes mot godkjentlisten når nettleseren spør.
  if (resultat.omdirigering) {
    return new Response(null, {
      status: 302,
      headers: { ...SIKKERHETSHEADERE, Location: lagProxyUrl(resultat.omdirigering.href, listeAv) },
    });
  }

  const { svar } = resultat;
  const innholdstype = svar.headere.get('content-type') ?? 'application/octet-stream';
  const type = innholdstype.toLowerCase();
  // Statuskoder som ikke kan ha innhold, gjøres om til 200.
  const svarStatus = [204, 205, 304].includes(svar.status) ? 200 : svar.status;

  // ── 3. HTML: skriv om adressene ─────────────────────────────
  if (type.includes('text/html') || type.includes('application/xhtml')) {
    const html = omskrivHtml(dekod(svar.bytes, type), svar.url, listeAv);
    return new Response(html, {
      status: svarStatus,
      headers: { ...SIKKERHETSHEADERE, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  // ── 4. CSS: skriv om url(...) og @import ────────────────────
  if (type.includes('text/css')) {
    const css = omskrivCss(dekod(svar.bytes, type), svar.url, listeAv);
    return new Response(css, {
      status: svarStatus,
      headers: { ...SIKKERHETSHEADERE, 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'private, max-age=3600' },
    });
  }

  // ── 5. JavaScript: sendes ikke videre ───────────────────────
  if (/javascript|ecmascript/.test(type)) {
    return new Response(null, { status: 204, headers: SIKKERHETSHEADERE });
  }

  // ── 6. Alt annet (bilder, skrifttyper …): send som det er ───
  return new Response(svar.bytes, {
    status: svarStatus,
    headers: { ...SIKKERHETSHEADERE, 'Content-Type': innholdstype, 'Cache-Control': 'private, max-age=3600' },
  });
}

// Proxyen støtter bare GET (vanlige lenker og søk).
export async function POST() {
  return feilside(
    'Surfeproxyen støtter bare vanlige lenker og søk (GET), ikke skjemaer som sender inn data (POST), som innlogging.',
    405
  );
}

// Gjør bytes om til tekst med riktig tegnsett (utf-8 hvis ikke oppgitt).
function dekod(bytes, innholdstype) {
  const tegnsett = innholdstype.match(/charset=([^;\s]+)/)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(tegnsett).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

// Gjør tekst trygg å sette inn i HTML (så < og > ikke blir til tagger).
function esc(tekst) {
  return String(tekst).replace(/[&<>"']/g, (t) => `&#${t.charCodeAt(0)};`);
}

// En enkel norsk feilside som vises inni surfevinduet.
function feilside(melding, status, blokkertUrl) {
  const tittel = status === 403 ? 'Ikke godkjent' : 'Kunne ikke vise siden';
  const html = `<!DOCTYPE html>
<html lang="no"><head><meta charset="utf-8"><title>${esc(tittel)}</title>
<style>
  body { font-family: system-ui, sans-serif; background: #f6f7f9; color: #1d2330; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
  .boks { background: #fff; border: 1px solid #dde2e8; border-radius: 12px; padding: 28px 32px; max-width: 560px; }
  h1 { margin: 0 0 8px; font-size: 1.4rem; }
  p { line-height: 1.5; }
  code { background: #f0f2f5; padding: 2px 6px; border-radius: 4px; overflow-wrap: anywhere; }
  .liten { color: #5f6b7a; font-size: .9rem; }
</style></head>
<body><div class="boks">
  <h1>${status === 403 ? '🚫 ' : '⚠️ '}${esc(tittel)}</h1>
  <p>${esc(melding)}</p>
  ${blokkertUrl ? `<p class="liten">Adressen var: <code>${esc(blokkertUrl)}</code></p>` : ''}
  ${status === 403 ? '<p class="liten">Godkjentlisten ligger i <code>lib/config.js</code>.</p>' : ''}
  <p class="liten">Bruk tilbake-knappen for å gå tilbake.</p>
</div></body></html>`;
  return new Response(html, {
    status,
    headers: { ...SIKKERHETSHEADERE, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
