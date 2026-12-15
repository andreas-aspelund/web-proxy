"use client";
import { useState, useRef } from "react";
export default function Home() {
  const [mode, setMode] = useState<"remote" | "proxy">("remote");
  const [status, setStatus] = useState<"idle" | "starting" | "ready" | "error">("idle");
  const running = useRef(false);
  async function start() {
    if (running.current) return;
    running.current = true;
    setStatus("starting");
    const deadline = Date.now() + 90000;
    try {
      while (Date.now() < deadline) {
        try {
          const r = await fetch("/api/browser-ready", {cache: "no-store", signal: AbortSignal.timeout(8000)});
          if (r.ok && (await r.json()).ready === true) {
            setStatus("ready");
            return;
          }
        } catch { /* retry */ }
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      setStatus("error");
    } finally { running.current = false; }
  }
  return (
    <main className="shell">
      <header className="top">
        <div className="brand"><span className="brandIcon">◉</span><span>Surf<span className="accent">Proxy</span></span><span className="beta">BETA</span></div>
        <button className="remoteLink" onClick={() => {setMode("remote"); void start();}} disabled={status === "starting"}>Klargjør nettleser</button>
      </header>

      <div className="modeBar" aria-label="Nettlesermodus">
        <button aria-pressed={mode === "remote"} onClick={() => setMode("remote")}>Ekstern Chromium</button>
        <button aria-pressed={mode === "proxy"} onClick={() => setMode("proxy")}>Vanlig proxy (midlertidig deaktivert)</button>
      </div>
      {mode === "remote" ? <section className="browser remotePanel">
        <h1>Ekstern nettleser</h1>
        <p>Chromium i Frankfurt med Selkies. Logg inn med GitHub i den nye fanen.</p>
        <button className="remoteLink primaryRemote" onClick={start} disabled={status === "starting"}>{status === "starting" ? "Starter nettleseren …" : status === "error" ? "Prøv igjen" : "Klargjør nettleser"}</button>
        <div role="status" aria-live="polite">
          {status === "starting" && <p>Venter på serveren i Frankfurt …</p>}
          {status === "error" && <p>Serveren svarte ikke innen 90 sekunder. Prøv igjen.</p>}
          {status === "ready" && <><p>Innloggingsgatewayen svarer.</p><a className="remoteLink primaryRemote" href="https://surfproxy-browser-v4.fly.dev/workspace/" target="_blank" rel="noopener noreferrer">Åpne SurfProxy-nettleser ↗</a></>}
        </div>
        <p>Bruk adressefeltet i SurfProxy eller Chromium. Lukk fanen når du er ferdig.</p>
        <p>Serverstatus og automatisk stopp er ikke verifisert her.</p>
      </section> : <section className="browser remotePanel"><h1>Vanlig proxy</h1><p>Midlertidig deaktivert mens sikkerheten gjennomgås. Bruk ekstern Chromium i mellomtiden.</p></section>}
      <p className="disclaimer">SurfProxy er en eksperimentell proxy. Bruk bare nettsteder du har rett til å besøke. Noen nettsteder blokkerer proxy-trafikk eller krever funksjoner som ikke støttes.</p>
    </main>
  );
}
