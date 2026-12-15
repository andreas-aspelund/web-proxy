"use client";
import { useEffect, useState } from "react";
const workspace = "https://surfproxy-browser-v4.fly.dev/workspace/";
export default function Home() {
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function start() {
      const deadline = Date.now() + 90000;
      while (!controller.signal.aborted && Date.now() < deadline) {
        try {
          const r = await fetch("/api/browser-ready", {cache:"no-store", signal:AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])});
          if (r.ok && (await r.json()).ready === true && !controller.signal.aborted) {
            window.location.replace(workspace); return;
          }
        } catch { /* retry */ }
        if (!controller.signal.aborted) await new Promise(resolve => setTimeout(resolve,2000));
      }
      if (!controller.signal.aborted) setError(true);
    }
    void start();
    return () => controller.abort();
  }, [attempt]);
  return <main className="shell"><section className="browser remotePanel"><h1>SurfProxy 5.1</h1><p role="status">{error ? "Serveren svarte ikke innen 90 sekunder." : "Klargjør nettleseren automatisk …"}</p>{error && <button className="remoteLink" onClick={()=>{setError(false);setAttempt(n=>n+1);}}>Prøv igjen</button>}<p>Du fortsetter i samme fane. GitHub-innlogging kan være nødvendig.</p><a className="remoteLink" href={workspace}>Åpne direkte</a></section></main>;
}
