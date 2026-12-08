'use client';
// ─────────────────────────────────────────────────────────────
//  NETTSIDEN  (kjører i nettleseren)
//
//  Her skriver du inn en adresse. Nettsiden spør proxyen vår
//  (/api/proxy), og viser alt proxyen fikk tilbake.
// ─────────────────────────────────────────────────────────────

import { useState } from 'react';

// Eksempler du kan klikke på. Hvert eksempel viser noe nytt.
const EKSEMPLER = [
  { navn: 'Enkel nettside', url: 'https://example.com', lærer: 'Et helt vanlig svar: 200 OK og litt HTML.' },
  { navn: 'JSON-data', url: 'https://jsonplaceholder.typicode.com/todos/1', lærer: 'Data i JSON-format, slik API-er sender det.' },
  { navn: 'Pokémon-API', url: 'https://pokeapi.co/api/v2/pokemon/pikachu', lærer: 'Et ekte, åpent API med mye data.' },
  { navn: 'Siden finnes ikke', url: 'https://httpbin.org/status/404', lærer: 'Statuskode 404 – nettstedet sier at siden ikke finnes.' },
  { navn: 'Serverfeil', url: 'https://httpbin.org/status/500', lærer: 'Statuskode 500 – noe gikk galt på serveren.' },
  { navn: 'Omdirigeringer', url: 'https://httpbin.org/redirect/3', lærer: 'Proxyen blir sendt videre tre ganger før den kommer frem.' },
  { navn: 'Hva proxyen sendte', url: 'https://httpbin.org/headers', lærer: 'httpbin viser headerne den fikk – altså det proxyen sendte.' },
  { navn: 'Bilde', url: 'https://httpbin.org/image/png', lærer: 'Et bilde er binære data, ikke tekst.' },
  { navn: 'Tregt svar', url: 'https://httpbin.org/delay/3', lærer: 'Nettstedet venter 3 sekunder før det svarer.' },
  { navn: 'Wikipedia', url: 'https://no.wikipedia.org/wiki/Oslo', lærer: 'En stor, ekte nettside. Se hvor mye HTML det er!' },
  { navn: 'Ikke godkjent', url: 'https://www.vg.no', lærer: 'Står ikke på godkjentlisten, så proxyen sier nei (403).' },
  { navn: 'Lur omdirigering', url: 'https://httpbin.org/redirect-to?url=https://www.vg.no', lærer: 'En godkjent side prøver å sende proxyen videre til en ikke-godkjent side.' },
];

// Korte forklaringer på vanlige headere.
const HEADER_FORKLARING = {
  'content-type': 'Hva slags innhold det er (HTML, JSON, bilde …).',
  'content-length': 'Hvor mange bytes innholdet er.',
  'content-encoding': 'Om innholdet er komprimert (f.eks. gzip).',
  server: 'Hvilken serverprogramvare nettstedet bruker.',
  date: 'Når svaret ble laget.',
  'cache-control': 'Hvor lenge svaret kan lagres (caches).',
  'set-cookie': 'Nettstedet vil lagre en informasjonskapsel.',
  location: 'Hvor vi blir omdirigert til.',
  etag: 'Et «fingeravtrykk» av innholdet, brukes til caching.',
  'last-modified': 'Når innholdet sist ble endret.',
  'access-control-allow-origin': 'CORS: hvilke nettsider som får lese svaret.',
};

function forklarStatus(status) {
  const kjente = {
    200: 'OK – alt gikk bra.',
    301: 'Flyttet permanent.',
    302: 'Funnet – men på en annen adresse.',
    304: 'Ikke endret siden sist.',
    400: 'Ugyldig forespørsel.',
    401: 'Du må logge inn.',
    403: 'Ingen tilgang.',
    404: 'Siden finnes ikke.',
    418: 'Jeg er en tekanne (en spøk i HTTP-standarden).',
    500: 'Feil på serveren.',
    502: 'Proxyen fikk ikke kontakt med nettstedet.',
    503: 'Tjenesten er utilgjengelig.',
    504: 'Nettstedet svarte ikke i tide.',
  };
  if (kjente[status]) return kjente[status];
  if (status < 300) return 'Vellykket.';
  if (status < 400) return 'Omdirigering.';
  if (status < 500) return 'Feil i forespørselen (klientfeil).';
  return 'Feil på serveren.';
}

function statusFarge(status) {
  if (status < 300) return 'grønn';
  if (status < 400) return 'blå';
  if (status < 500) return 'oransje';
  return 'rød';
}

export default function ProxyApp({ godkjenteNettsteder, kanSkruAv }) {
  const [adresse, setAdresse] = useState('https://example.com');
  const [godkjentliste, setGodkjentliste] = useState(true);
  const [tilstand, setTilstand] = useState('venter'); // venter | henter | ferdig
  const [resultat, setResultat] = useState(null);
  const [proxyAdresse, setProxyAdresse] = useState('');

  async function hent(url = adresse) {
    setAdresse(url);
    setTilstand('henter');
    setResultat(null);

    // Dette er forespørselen NETTLESEREN sender til PROXYEN.
    const parametere = new URLSearchParams({ url });
    if (!godkjentliste) parametere.set('godkjentliste', 'av');
    const sti = `/api/proxy?${parametere}`;
    setProxyAdresse(sti);

    try {
      const svar = await fetch(sti);
      const data = await svar.json();
      setResultat({ proxyStatus: svar.status, ...data });
    } catch (e) {
      setResultat({ proxyStatus: 0, feil: `Fikk ikke kontakt med proxyen: ${e.message}` });
    }
    setTilstand('ferdig');
  }

  return (
    <main>
      <header>
        <h1>Webproxy</h1>
        <p className="undertittel">Et læringsprosjekt: se hva som skjer når en proxy henter en nettside for deg.</p>
        <a className="surflenke" href="/surf">
          Åpne surfemodus →
        </a>
      </header>

      <Flyt tilstand={tilstand} resultat={resultat} />

      <form
        className="kort"
        onSubmit={(e) => {
          e.preventDefault();
          hent();
        }}
      >
        <label htmlFor="adresse">Adresse som proxyen skal hente</label>
        <div className="rad">
          <input
            id="adresse"
            type="text"
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            placeholder="https://example.com"
            spellCheck={false}
          />
          <button type="submit" disabled={tilstand === 'henter'}>
            {tilstand === 'henter' ? 'Henter …' : 'Hent'}
          </button>
        </div>

        <div className="bryter">
          <label>
            <input
              type="checkbox"
              checked={godkjentliste || !kanSkruAv}
              disabled={!kanSkruAv}
              onChange={(e) => setGodkjentliste(e.target.checked)}
            />{' '}
            Godkjentliste på
          </label>
          <span className="hjelpetekst">
            {kanSkruAv
              ? 'Du kjører på din egen maskin, så du kan skru av godkjentlisten.'
              : 'Låst: på Vercel er godkjentlisten alltid på, så proxyen ikke kan misbrukes.'}
          </span>
        </div>

        <details>
          <summary>Godkjente nettsteder ({godkjenteNettsteder.length})</summary>
          <ul className="liste">
            {godkjenteNettsteder.map((n) => (
              <li key={n}>
                <code>{n}</code>
              </li>
            ))}
          </ul>
          <p className="hjelpetekst">
            Listen ligger i <code>lib/config.js</code>.
          </p>
        </details>
      </form>

      <section className="kort">
        <h2>Prøv et eksempel</h2>
        <div className="eksempler">
          {EKSEMPLER.map((eks) => (
            <button
              key={eks.url}
              className="eksempel"
              onClick={() => hent(eks.url)}
              disabled={tilstand === 'henter'}
              title={eks.url}
            >
              <strong>{eks.navn}</strong>
              <span>{eks.lærer}</span>
            </button>
          ))}
        </div>
      </section>

      {resultat && <Resultat resultat={resultat} proxyAdresse={proxyAdresse} />}
    </main>
  );
}

// Viser veien: Nettleseren → Proxyen → Nettstedet
function Flyt({ tilstand, resultat }) {
  const feilet = resultat?.feil;
  return (
    <div className={`flyt ${tilstand}`}>
      <div className="boks">
        <strong>Nettleseren din</strong>
        <span>sender adressen til proxyen</span>
      </div>
      <div className="pil">→</div>
      <div className="boks proxy">
        <strong>Proxyen</strong>
        <span>sjekker adressen og henter siden</span>
      </div>
      <div className={`pil ${feilet ? 'stoppet' : ''}`}>{feilet ? '✕' : '→'}</div>
      <div className="boks">
        <strong>Nettstedet</strong>
        <span>sender svaret tilbake</span>
      </div>
    </div>
  );
}

function Resultat({ resultat, proxyAdresse }) {
  const { feil, steg = [], svar, sendteHeadere, godkjentliste } = resultat;

  return (
    <section className="kort">
      <h2>Resultat</h2>

      <p className="hjelpetekst">
        Nettleseren spurte proxyen: <code>GET {proxyAdresse}</code>
        <br />
        Godkjentliste: <strong>{godkjentliste === false ? 'av' : 'på'}</strong>
      </p>

      {feil && (
        <div className="feilboks">
          <strong>Proxyen svarte {resultat.proxyStatus}:</strong> {feil}
        </div>
      )}

      {sendteHeadere && (
        <details>
          <summary>Headere proxyen sendte til nettstedet</summary>
          <HeaderTabell headere={Object.entries(sendteHeadere)} />
          <p className="hjelpetekst">
            Node.js legger i tillegg til noen headere selv, f.eks. <code>accept-encoding</code>. Prøv eksempelet «Hva
            proxyen sendte» for å se alle.
          </p>
        </details>
      )}

      {steg.length > 0 && (
        <>
          <h3>{steg.length > 1 ? `Reisen (${steg.length} steg)` : 'Svar fra nettstedet'}</h3>
          <ol className="steg">
            {steg.map((s, i) => (
              <li key={i}>
                <div className="steghode">
                  <span className={`status ${statusFarge(s.status)}`}>
                    {s.status} {s.statusTekst}
                  </span>
                  <code className="url">{s.url}</code>
                </div>
                <p className="hjelpetekst">{forklarStatus(s.status)}</p>
                <details open={i === steg.length - 1 && !feil}>
                  <summary>Headere i svaret ({s.headere.length})</summary>
                  <HeaderTabell headere={s.headere} visForklaring />
                </details>
              </li>
            ))}
          </ol>
        </>
      )}

      {svar && (
        <>
          <h3>Innhold</h3>
          <p className="hjelpetekst">
            {svar.innholdstype || 'ukjent type'} · {formaterBytes(svar.antallBytes)} · hentet på {svar.tidMs} ms
            {svar.avkortet && ' · avkortet (for stort)'}
          </p>
          <Innhold svar={svar} />
        </>
      )}
    </section>
  );
}

function HeaderTabell({ headere, visForklaring = false }) {
  return (
    <table>
      <tbody>
        {headere.map(([navn, verdi], i) => (
          <tr key={i}>
            <th>{navn}</th>
            <td>
              <code>{verdi}</code>
              {visForklaring && HEADER_FORKLARING[navn.toLowerCase()] && (
                <div className="hjelpetekst">{HEADER_FORKLARING[navn.toLowerCase()]}</div>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const MAKS_TEGN_VIST = 200_000;

function Innhold({ svar }) {
  if (svar.koding === 'base64') {
    return <img className="bilde" src={`data:${svar.innholdstype};base64,${svar.innhold}`} alt="Bilde hentet av proxyen" />;
  }
  if (svar.koding === 'ingen') {
    return <p className="hjelpetekst">Binært innhold (ikke tekst eller bilde) – vises ikke.</p>;
  }

  let tekst = svar.innhold;
  if (svar.innholdstype.includes('json')) {
    try {
      tekst = JSON.stringify(JSON.parse(tekst), null, 2); // pen formatering
    } catch {
      /* ikke gyldig JSON – vis som den er */
    }
  }
  if (!tekst) return <p className="hjelpetekst">(Tomt svar)</p>;

  const forLang = tekst.length > MAKS_TEGN_VIST;
  return (
    <>
      <pre className="innhold">{forLang ? tekst.slice(0, MAKS_TEGN_VIST) : tekst}</pre>
      {forLang && (
        <p className="hjelpetekst">Viser de første {MAKS_TEGN_VIST.toLocaleString('no')} tegnene.</p>
      )}
    </>
  );
}

function formaterBytes(n) {
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
