// ─────────────────────────────────────────────────────────────
//  SELVE PROXYEN  (kjører på serveren, ikke i nettleseren)
//
//  Nettleseren spør:   /api/proxy?url=https://example.com
//  Proxyen gjør:       1) sjekker adressen
//                      2) henter siden fra nettstedet
//                      3) sender svaret tilbake til nettleseren som JSON
// ─────────────────────────────────────────────────────────────

import {
  erGodkjent,
  kanSkruAvGodkjentliste,
  MAKS_BYTES,
  MAKS_OMDIRIGERINGER,
  TIDSGRENSE_MS,
} from '../../../lib/config';

// Sier til Next.js at denne ruten skal kjøres på nytt hver gang
// (ikke lagres/caches), siden svaret avhenger av adressen.
export const dynamic = 'force-dynamic';

// Headerne proxyen sender til nettstedet. Legg merke til at vi IKKE
// sender videre informasjonskapsler (cookies) eller andre headere fra
// nettleseren din – proxyen spør på egne vegne.
const SENDTE_HEADERE = {
  'User-Agent': 'Webproxy-laeringsprosjekt/1.0',
  Accept: '*/*',
};

// Liten hjelpefunksjon for å sende feilmeldinger tilbake.
function feil(melding, status, ekstra = {}) {
  return Response.json({ feil: melding, ...ekstra }, { status });
}

export async function GET(request) {
  const startTid = Date.now();
  const parametere = request.nextUrl.searchParams;

  // ── 1. Les og sjekk adressen ────────────────────────────────
  const adresse = parametere.get('url');
  if (!adresse) {
    return feil('Du må oppgi en adresse, f.eks. ?url=https://example.com', 400);
  }

  let url;
  try {
    url = new URL(adresse);
  } catch {
    return feil(`«${adresse}» er ikke en gyldig adresse. Husk https:// foran.`, 400);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return feil('Proxyen kan bare hente adresser som begynner med http:// eller https://', 400);
  }

  // ── 2. Skal godkjentlisten brukes? ──────────────────────────
  // Nettleseren kan BE om å skru den av, men det er serveren som
  // bestemmer. På Vercel er svaret alltid «nei».
  const baOmAvskrudd = parametere.get('godkjentliste') === 'av';
  const godkjentlistePå = !(baOmAvskrudd && kanSkruAvGodkjentliste());

  // ── 3. Hent siden – og følg eventuelle omdirigeringer selv ──
  // Vi bruker redirect: 'manual' så vi kan sjekke HVER adresse mot
  // godkjentlisten. Ellers kunne en godkjent side sende oss videre
  // til en side som ikke er godkjent.
  const steg = [];
  let gjeldendeUrl = url;

  for (let forsøk = 0; ; forsøk++) {
    if (godkjentlistePå) {
      if (!erGodkjent(gjeldendeUrl.hostname)) {
        return feil(
          `«${gjeldendeUrl.hostname}» står ikke på godkjentlisten, så proxyen henter ikke derfra.`,
          403,
          { steg, godkjentliste: godkjentlistePå }
        );
      }
      if (gjeldendeUrl.port !== '') {
        return feil('Med godkjentlisten på kan proxyen bare bruke vanlige porter (80 og 443).', 403, {
          steg,
          godkjentliste: godkjentlistePå,
        });
      }
    }

    let svar;
    try {
      svar = await fetch(gjeldendeUrl, {
        headers: SENDTE_HEADERE,
        redirect: 'manual',
        signal: AbortSignal.timeout(TIDSGRENSE_MS),
        cache: 'no-store',
      });
    } catch (e) {
      if (e.name === 'TimeoutError') {
        return feil(`Nettstedet svarte ikke innen ${TIDSGRENSE_MS / 1000} sekunder.`, 504, {
          steg,
          godkjentliste: godkjentlistePå,
        });
      }
      return feil(`Klarte ikke å koble til ${gjeldendeUrl.hostname}: ${forklarNettverksfeil(e)}`, 502, {
        steg,
        godkjentliste: godkjentlistePå,
      });
    }

    // Husk dette steget, så nettsiden kan vise hele «reisen».
    steg.push({
      url: gjeldendeUrl.href,
      status: svar.status,
      statusTekst: svar.statusText,
      headere: [...svar.headers], // liste med [navn, verdi]
    });

    // Er det en omdirigering? (statuskode 3xx med en Location-header)
    const nyAdresse = svar.headers.get('location');
    if (svar.status >= 300 && svar.status < 400 && nyAdresse) {
      await svar.body?.cancel(); // vi trenger ikke innholdet
      if (forsøk >= MAKS_OMDIRIGERINGER) {
        return feil(`Ga opp etter ${MAKS_OMDIRIGERINGER} omdirigeringer.`, 502, {
          steg,
          godkjentliste: godkjentlistePå,
        });
      }
      // Location kan være relativ («/ny-side»), så vi regner den ut
      // ut fra adressen vi står på nå.
      gjeldendeUrl = new URL(nyAdresse, gjeldendeUrl);
      continue;
    }

    // ── 4. Les innholdet (men ikke mer enn MAKS_BYTES) ────────
    const { bytes, avkortet } = await lesMedGrense(svar.body, MAKS_BYTES);
    const innholdstype = svar.headers.get('content-type') ?? '';

    // ── 5. Send alt tilbake til nettleseren ───────────────────
    return Response.json({
      godkjentliste: godkjentlistePå,
      sendteHeadere: SENDTE_HEADERE,
      steg,
      svar: {
        status: svar.status,
        statusTekst: svar.statusText,
        innholdstype,
        antallBytes: bytes.length,
        avkortet,
        tidMs: Date.now() - startTid,
        ...pakkInnhold(bytes, innholdstype),
      },
    });
  }
}

// Gjør tekniske feilkoder om til noe som er lettere å forstå.
function forklarNettverksfeil(e) {
  const kode = e.cause?.code;
  const forklaringer = {
    ENOTFOUND: 'fant ikke nettstedet (DNS-oppslaget feilet). Er adressen riktig?',
    ECONNREFUSED: 'nettstedet nektet tilkoblingen.',
    ECONNRESET: 'tilkoblingen ble brutt underveis.',
    ETIMEDOUT: 'tilkoblingen tok for lang tid.',
    CERT_HAS_EXPIRED: 'sikkerhetssertifikatet til nettstedet er utløpt.',
  };
  return forklaringer[kode] ?? (kode ? `${kode}` : e.cause?.message ?? e.message);
}

// Leser en strøm av data bit for bit, og stopper når vi har nok.
async function lesMedGrense(strøm, grense) {
  if (!strøm) return { bytes: new Uint8Array(), avkortet: false };

  const leser = strøm.getReader();
  const biter = [];
  let totalt = 0;
  let avkortet = false;

  while (true) {
    const { done, value } = await leser.read();
    if (done) break;
    biter.push(value);
    totalt += value.length;
    if (totalt > grense) {
      avkortet = true;
      await leser.cancel();
      break;
    }
  }

  const bytes = new Uint8Array(Math.min(totalt, grense));
  let posisjon = 0;
  for (const bit of biter) {
    const plass = bytes.length - posisjon;
    bytes.set(plass < bit.length ? bit.subarray(0, plass) : bit, posisjon);
    posisjon += Math.min(bit.length, plass);
    if (posisjon >= bytes.length) break;
  }
  return { bytes, avkortet };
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
