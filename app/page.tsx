"use client";
import { useState } from "react";
export default function Home() {
  const [mode, setMode] = useState<"remote" | "proxy">("remote");
  return (
    <main className="shell">
      <header className="top">
        <div className="brand"><span className="brandIcon">◉</span><span>Surf<span className="accent">Proxy</span></span><span className="beta">BETA</span></div>
        <a className="remoteLink" href="https://surfproxy-browser-v4.fly.dev/" target="_blank" rel="noopener noreferrer">Åpne ekstern nettleser ↗</a>
      </header>

      <div className="modeBar" aria-label="Nettlesermodus">
        <button aria-pressed={mode === "remote"} onClick={() => setMode("remote")}>Ekstern Chromium</button>
        <button aria-pressed={mode === "proxy"} onClick={() => setMode("proxy")}>Vanlig proxy (midlertidig deaktivert)</button>
      </div>
      {mode === "remote" ? <section className="browser remotePanel">
        <h1>Ekstern nettleser</h1>
        <p>Chromium i Frankfurt med Selkies. Logg inn med GitHub i den nye fanen.</p>
        <a className="remoteLink primaryRemote" href="https://surfproxy-browser-v4.fly.dev/" target="_blank" rel="noopener noreferrer">Start nettleser ↗</a>
        <p>Bruk adressefeltet i Chromium. Lukk fanen når du er ferdig.</p>
        <p>Serverstatus og automatisk stopp er ikke verifisert her.</p>
      </section> : <section className="browser remotePanel"><h1>Vanlig proxy</h1><p>Midlertidig deaktivert mens sikkerheten gjennomgås. Bruk ekstern Chromium i mellomtiden.</p></section>}
      <p className="disclaimer">SurfProxy er en eksperimentell proxy. Bruk bare nettsteder du har rett til å besøke. Noen nettsteder blokkerer proxy-trafikk eller krever funksjoner som ikke støttes.</p>
    </main>
  );
}
