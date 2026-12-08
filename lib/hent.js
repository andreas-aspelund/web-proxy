// ─────────────────────────────────────────────────────────────
//  FELLES HENTEKODE
//  Brukes av både læringsproxyen (/api/proxy) og surfeproxyen
//  (/api/vis), så reglene er nøyaktig like begge steder.
// ─────────────────────────────────────────────────────────────

import { erGodkjent, kanSkruAvGodkjentliste, MAKS_OMDIRIGERINGER, TIDSGRENSE_MS } from './config';

// Headerne proxyen sender til nettstedet. Vi sender IKKE videre
// informasjonskapsler (cookies) eller andre headere fra nettleseren
// din – proxyen spør på egne vegne.
export const SENDTE_HEADERE = {
  'User-Agent': 'Webproxy-laeringsprosjekt/1.0',
  Accept: '*/*',
};

// Nettleseren kan BE om å skru av godkjentlisten, men det er serveren
// som bestemmer. På Vercel er svaret alltid «nei».
export function brukGodkjentliste(baOmAvskrudd) {
  return !(baOmAvskrudd && kanSkruAvGodkjentliste());
}

// Gjør teksten brukeren skrev inn om til en URL – eller en feil.
export function tolkAdresse(adresse) {
  if (!adresse) {
    return { feil: 'Du må oppgi en adresse, f.eks. https://example.com', status: 400 };
  }
  let url;
  try {
    url = new URL(adresse);
  } catch {
    return { feil: `«${adresse}» er ikke en gyldig adresse. Husk https:// foran.`, status: 400 };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { feil: 'Proxyen kan bare hente adresser som begynner med http:// eller https://', status: 400 };
  }
  return { url };
}

// Sjekker én adresse mot godkjentlisten. Gir tilbake en feilmelding,
// eller null hvis alt er i orden.
function sjekkGodkjentliste(url) {
  if (!erGodkjent(url.hostname)) {
    return `«${url.hostname}» står ikke på godkjentlisten, så proxyen henter ikke derfra.`;
  }
  if (url.port !== '') {
    return 'Med godkjentlisten på kan proxyen bare bruke vanlige porter (80 og 443).';
  }
  return null;
}

// Henter en adresse og følger omdirigeringer SELV, slik at hver
// adresse sjekkes mot godkjentlisten. (Ellers kunne en godkjent side
// sende oss videre til en side som ikke er godkjent.)
//
// Med følgOmdirigeringer: false følger vi IKKE omdirigeringer, men gir
// tilbake hvor nettstedet ville sende oss (brukes av surfeproxyen, så
// nettleseren selv får vite at den er flyttet til en ny adresse).
//
// Gir tilbake enten
//   { steg, svar: { url, status, statusTekst, headere, bytes, avkortet } }
// eller
//   { steg, omdirigering }          (bare med følgOmdirigeringer: false)
// eller
//   { steg, feil, status }
export async function hent(startUrl, { godkjentlistePå, maksBytes, følgOmdirigeringer = true }) {
  const steg = [];
  let gjeldendeUrl = startUrl;

  for (let forsøk = 0; ; forsøk++) {
    if (godkjentlistePå) {
      const nei = sjekkGodkjentliste(gjeldendeUrl);
      if (nei) return { steg, feil: nei, status: 403, blokkertUrl: gjeldendeUrl.href };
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
        return { steg, feil: `Nettstedet svarte ikke innen ${TIDSGRENSE_MS / 1000} sekunder.`, status: 504 };
      }
      return {
        steg,
        feil: `Klarte ikke å koble til ${gjeldendeUrl.hostname}: ${forklarNettverksfeil(e)}`,
        status: 502,
      };
    }

    // Husk dette steget, så vi kan vise hele «reisen».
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
      if (!følgOmdirigeringer) {
        return { steg, omdirigering: new URL(nyAdresse, gjeldendeUrl) };
      }
      if (forsøk >= MAKS_OMDIRIGERINGER) {
        return { steg, feil: `Ga opp etter ${MAKS_OMDIRIGERINGER} omdirigeringer.`, status: 502 };
      }
      // Location kan være relativ («/ny-side»), så vi regner den ut
      // ut fra adressen vi står på nå.
      gjeldendeUrl = new URL(nyAdresse, gjeldendeUrl);
      continue;
    }

    const { bytes, avkortet } = await lesMedGrense(svar.body, maksBytes);
    return {
      steg,
      svar: {
        url: gjeldendeUrl,
        status: svar.status,
        statusTekst: svar.statusText,
        headere: svar.headers,
        bytes,
        avkortet,
      },
    };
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
