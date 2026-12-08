// ─────────────────────────────────────────────────────────────
//  LÆRINGSPROXYEN  (kjører på serveren, ikke i nettleseren)
//
//  Nettleseren spør:   /api/proxy?url=https://example.com
//  Proxyen gjør:       1) sjekker adressen
//                      2) henter siden fra nettstedet (lib/hent.js)
//                      3) sender ALT den fant ut tilbake som JSON,
//                         så nettsiden kan vise hva som skjedde
// ─────────────────────────────────────────────────────────────

import { MAKS_BYTES } from '../../../lib/config';
import { brukGodkjentliste, hent, SENDTE_HEADERE, tolkAdresse } from '../../../lib/hent';

// Sier til Next.js at denne ruten skal kjøres på nytt hver gang
// (ikke lagres/caches), siden svaret avhenger av adressen.
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const startTid = Date.now();
  const parametere = request.nextUrl.searchParams;

  // ── 1. Les og sjekk adressen ────────────────────────────────
  const { url, feil, status } = tolkAdresse(parametere.get('url'));
  if (feil) return Response.json({ feil }, { status });

  // ── 2. Skal godkjentlisten brukes? ──────────────────────────
  const godkjentlistePå = brukGodkjentliste(parametere.get('godkjentliste') === 'av');

  // ── 3. Hent siden (og følg omdirigeringer) ──────────────────
  const resultat = await hent(url, { godkjentlistePå, maksBytes: MAKS_BYTES });

  if (resultat.feil) {
    return Response.json(
      { feil: resultat.feil, steg: resultat.steg, godkjentliste: godkjentlistePå },
      { status: resultat.status }
    );
  }

  // ── 4. Send alt tilbake til nettleseren ─────────────────────
  const { svar } = resultat;
  const innholdstype = svar.headere.get('content-type') ?? '';

  return Response.json({
    godkjentliste: godkjentlistePå,
    sendteHeadere: SENDTE_HEADERE,
    steg: resultat.steg,
    svar: {
      status: svar.status,
      statusTekst: svar.statusTekst,
      innholdstype,
      antallBytes: svar.bytes.length,
      avkortet: svar.avkortet,
      tidMs: Date.now() - startTid,
      ...pakkInnhold(svar.bytes, innholdstype),
    },
  });
}

// Gjør innholdet klart til å sendes som JSON:
//  - tekst (HTML, JSON, CSS …) sendes som tekst
//  - bilder sendes som base64, så nettsiden kan vise dem
//  - annet binært innhold (PDF, zip …) sendes ikke
function pakkInnhold(bytes, innholdstype) {
  const type = innholdstype.toLowerCase();
  const erTekst =
    type === '' ||
    type.startsWith('text/') ||
    /json|xml|javascript|x-www-form-urlencoded/.test(type);

  if (erTekst) {
    return { koding: 'tekst', innhold: new TextDecoder().decode(bytes) };
  }
  if (type.startsWith('image/')) {
    return { koding: 'base64', innhold: Buffer.from(bytes).toString('base64') };
  }
  return { koding: 'ingen', innhold: null };
}
