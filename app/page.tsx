"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Tab = { id: number; url: string; title: string };

function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  if (/^[\w.-]+\.[a-z]{2,}([/:?#]|$)/i.test(trimmed)) return `https://${trimmed}`;
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

export default function Home() {
  const [tabs, setTabs] = useState<Tab[]>([{ id: 1, url: "", title: "Ny fane" }]);
  const [active, setActive] = useState(1);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);
  const current = tabs.find(t => t.id === active) ?? tabs[0];

  useEffect(() => { setAddress(current?.url ?? ""); }, [active, current?.url]);

  function navigate(raw: string) {
    const target = normalizeUrl(raw);
    if (!target) return;
    setBusy(true);
    setAddress(target);
    setTabs(prev => prev.map(t => t.id === active ? { ...t, url: target, title: new URL(target).hostname } : t));
    setHistory(prev => [...prev, target]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    navigate(address);
  }

  function newTab() {
    const id = Math.max(...tabs.map(t => t.id)) + 1;
    setTabs(prev => [...prev, { id, url: "", title: "Ny fane" }]);
    setActive(id);
  }

  function closeTab(id: number) {
    if (tabs.length === 1) {
      setTabs([{ id: 1, url: "", title: "Ny fane" }]);
      setActive(1);
      return;
    }
    const next = tabs.filter(t => t.id !== id);
    setTabs(next);
    if (active === id) setActive(next[next.length - 1].id);
  }

  const proxyUrl = current?.url ? `/api/proxy?url=${encodeURIComponent(current.url)}` : "";

  return (
    <main className="shell">
      <header className="top">
        <div className="brand"><span className="brandIcon">◉</span><span>Surf<span className="accent">Proxy</span></span><span className="beta">BETA</span></div>
        <div className="topHint">En separat nettleserflate for nettet</div>
      </header>

      <section className="browser">
        <div className="tabs">
          {tabs.map(tab => (
            <button key={tab.id} className={`tab ${tab.id === active ? "selected" : ""}`} onClick={() => setActive(tab.id)}>
              <span className="tabDot" /> <span className="tabTitle">{tab.title}</span>
              <span className="close" onClick={e => { e.stopPropagation(); closeTab(tab.id); }}>×</span>
            </button>
          ))}
          <button className="addTab" onClick={newTab} aria-label="Ny fane">+</button>
        </div>

        <form className="toolbar" onSubmit={submit}>
          <button type="button" className="navButton" title="Tilbake" onClick={() => history.length > 1 && navigate(history[history.length - 2])}>‹</button>
          <button type="button" className="navButton" title="Frem" disabled>›</button>
          <button type="button" className="navButton" title="Last inn på nytt" onClick={() => { if (current?.url && frame.current) frame.current.src = proxyUrl; }}>↻</button>
          <div className="addressWrap"><span className="lock">⌁</span><input value={address} onChange={e => setAddress(e.target.value)} placeholder="Søk eller skriv inn en nettadresse" spellCheck={false}/></div>
          <button className="go" type="submit">Gå</button>
        </form>

        <div className="viewport">
          {!current?.url ? (
            <div className="welcome">
              <div className="welcomeMark">◉</div>
              <h1>Hva vil du utforske?</h1>
              <p>Skriv inn en nettadresse eller et søk i adressefeltet.</p>
              <form className="bigSearch" onSubmit={submit}>
                <span>⌕</span><input value={address} onChange={e => setAddress(e.target.value)} placeholder="f.eks. https://example.com" />
                <button type="submit">Åpne</button>
              </form>
              <div className="quickLinks">
                {["https://example.com", "https://wikipedia.org", "https://krillion.io"].map(url =>
                  <button key={url} onClick={() => navigate(url)}>{new URL(url).hostname}<span>↗</span></button>
                )}
              </div>
              <div className="notice">Merk: Ikke alle nettsteder tillater innlasting gjennom en proxy. Innlogging, spill og sanntidsfunksjoner kan ha begrensninger.</div>
            </div>
          ) : (
            <>
              {busy && <div className="loading"><span className="spinner"/> Laster inn…</div>}
              <iframe
                key={`${active}-${current.url}`}
                ref={frame}
                src={proxyUrl}
                title="SurfProxy visning"
                sandbox="allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads"
                onLoad={() => setBusy(false)}
              />
            </>
          )}
        </div>
        <footer className="status"><span className="statusDot"/> SurfProxy klar <span className="statusRight">Bygget for Vercel</span></footer>
      </section>
      <p className="disclaimer">SurfProxy er en eksperimentell proxy. Bruk bare nettsteder du har rett til å besøke. Noen nettsteder blokkerer proxy-trafikk eller krever funksjoner som ikke støttes.</p>
    </main>
  );
}
