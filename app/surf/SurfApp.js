'use client';
// ─────────────────────────────────────────────────────────────
//  SURFEVINDUET  (kjører i nettleseren)
//
//  Øverst: en adresselinje med knapper.
//  Resten: en <iframe> – et «vindu i vinduet» – som viser siden
//  gjennom surfeproxyen (/api/vis).
// ─────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from 'react';
import { finnEkteAdresse, lagProxyUrl } from '../../lib/proxyUrl';

// Gjør det du skrev i adressefeltet om til en adresse:
//  - «no.wikipedia.org/wiki/Oslo»  → https://no.wikipedia.org/wiki/Oslo
//  - «fotball»  (ingen punktum)     → søk på norsk Wikipedia
function tolkInntasting(tekst) {
  const t = tekst.trim();
  if (/^https?:\/\//i.test(t)) return t;
  if (!t.includes(' ') && t.includes('.')) return `https://${t}`;
  return `https://no.wikipedia.org/w/index.php?search=${encodeURIComponent(t)}`;
}

export default function SurfApp({ startAdresse, startside, kanSkruAv }) {
  const ramme = useRef(null);
  const [adressefelt, setAdressefelt] = useState(startAdresse);
  const [kilde, setKilde] = useState(() => lagProxyUrl(startAdresse));
  const [listeAv, setListeAv] = useState(false);
  const [laster, setLaster] = useState(true);
  const [fullskjerm, setFullskjerm] = useState(false);

  // Hold styr på om vi er i fullskjerm (brukeren kan også trykke Esc).
  useEffect(() => {
    const oppdater = () => setFullskjerm(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', oppdater);
    return () => document.removeEventListener('fullscreenchange', oppdater);
  }, []);

  function gåTil(adresse, godkjentlisteAv = listeAv) {
    setAdressefelt(adresse);
    setLaster(true);
    setKilde(lagProxyUrl(adresse, godkjentlisteAv && kanSkruAv));
  }

  // Kjøres hver gang en ny side er ferdig lastet i vinduet – også når
  // du har klikket på en lenke INNI siden.
  function sideLastet() {
    setLaster(false);
    try {
      // Vinduet viser en proxy-adresse (/api/vis?url=...). Vi finner den
      // ekte adressen og viser den i adressefeltet.
      const vindu = ramme.current.contentWindow;
      const ekte = finnEkteAdresse(vindu.location.pathname + vindu.location.search + vindu.location.hash);
      if (ekte) {
        // decodeURI gjør «Troms%C3%B8» om til «Tromsø», så det er lettere å lese.
        let lesbar = ekte;
        try {
          lesbar = decodeURI(ekte);
        } catch {
          /* behold som den er */
        }
        setAdressefelt(lesbar);
        // Oppdater adressen i nettleseren også, så du kan laste siden
        // på nytt eller dele lenken.
        window.history.replaceState(null, '', `/surf?url=${encodeURIComponent(ekte)}`);
      }
      document.title = vindu.document.title ? `${vindu.document.title} – Surf` : 'Surf – Webproxy';

      // Vis «laster …» når du klikker på en lenke inni siden.
      vindu.addEventListener('pagehide', () => setLaster(true));
    } catch {
      /* får ikke lest vinduet – ikke farlig */
    }
  }

  function byttFullskjerm() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  const vindu = () => ramme.current?.contentWindow;

  return (
    <div className="surf">
      <form
        className="verktøylinje"
        onSubmit={(e) => {
          e.preventDefault();
          gåTil(tolkInntasting(adressefelt));
        }}
      >
        <button type="button" title="Tilbake" onClick={() => vindu()?.history.back()}>
          ←
        </button>
        <button type="button" title="Frem" onClick={() => vindu()?.history.forward()}>
          →
        </button>
        <button type="button" title="Last inn på nytt" onClick={() => vindu()?.location.reload()}>
          ⟳
        </button>
        <button type="button" title="Startside" onClick={() => gåTil(startside)}>
          ⌂
        </button>

        <input
          className="adressefelt"
          type="text"
          value={adressefelt}
          onChange={(e) => setAdressefelt(e.target.value)}
          onFocus={(e) => e.target.select()}
          placeholder="Skriv en adresse, eller et ord for å søke på Wikipedia"
          spellCheck={false}
          aria-label="Adresse"
        />

        {kanSkruAv && (
          <label className="liten-bryter" title="Godkjentlisten kan bare skrus av på din egen maskin">
            <input
              type="checkbox"
              checked={!listeAv}
              onChange={(e) => {
                setListeAv(!e.target.checked);
                gåTil(adressefelt, !e.target.checked);
              }}
            />
            Godkjentliste
          </label>
        )}

        <button type="button" title={fullskjerm ? 'Avslutt fullskjerm (Esc)' : 'Fullskjerm'} onClick={byttFullskjerm}>
          {fullskjerm ? '⤡' : '⛶'}
        </button>
        <a className="knapp" href="/" title="Tilbake til læringsmodus">
          Lær
        </a>
      </form>

      <div className={`lastelinje ${laster ? 'aktiv' : ''}`} />

      {/*
        sandbox: siden i vinduet får IKKE kjøre JavaScript (allow-scripts
        mangler). allow-same-origin lar oss lese adressen og tittelen,
        og allow-forms lar søkefelt virke.
      */}
      <iframe
        ref={ramme}
        className="surfevindu"
        src={kilde}
        onLoad={sideLastet}
        sandbox="allow-same-origin allow-forms"
        referrerPolicy="no-referrer"
        title="Nettside vist gjennom proxyen"
      />
    </div>
  );
}
