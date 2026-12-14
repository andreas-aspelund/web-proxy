import { NextRequest } from "next/server";
import { parse, serialize } from "parse5";
import ipaddr from "ipaddr.js";
import dns from "node:dns/promises";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = Number(process.env.MAX_RESPONSE_BYTES || 15_000_000);
const TIMEOUT_MS = Number(process.env.PROXY_TIMEOUT_MS || 20_000);
const HOP_HEADERS = new Set(["connection","keep-alive","proxy-authenticate","proxy-authorization","te","trailers","transfer-encoding","upgrade","host","content-length"]);

function blockedHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (ipaddr.isValid(host)) {
    const range = ipaddr.parse(host).range();
    return !["unicast"].includes(range);
  }
  return false;
}

async function validateTarget(target: URL) {
  if (!["http:", "https:"].includes(target.protocol)) throw new Error("Bare HTTP- og HTTPS-adresser støttes.");
  if (target.username || target.password) throw new Error("URL-er med innebygde brukernavn/passord støttes ikke.");
  if (blockedHost(target.hostname)) throw new Error("Denne adressen er blokkert av sikkerhetshensyn.");
  // Reject hostnames resolving to private/reserved IP ranges (basic SSRF protection).
  const records = await dns.lookup(target.hostname, { all: true, verbatim: true });
  if (!records.length || records.some(r => {
    try { return ipaddr.parse(r.address).range() !== "unicast"; } catch { return true; }
  })) throw new Error("Vertsnavnet peker mot en privat eller reservert IP-adresse.");
}

function proxyUrl(target: URL) {
  return `/api/proxy?url=${encodeURIComponent(target.toString())}`;
}

function rewriteCss(css: string, base: URL) {
  return css.replace(/url\((['"]?)(.*?)\1\)/gi, (_m, quote, raw) => {
    const value = String(raw).trim();
    if (!value || /^(data:|blob:|javascript:|#)/i.test(value)) return `url(${quote}${value}${quote})`;
    try { return `url("${proxyUrl(new URL(value, base))}")`; } catch { return `url(${quote}${value}${quote})`; }
  }).replace(/@import\s+(?:url\()?['"]?([^'")\s;]+)['"]?\)?/gi, (m, raw) => {
    try { return m.replace(raw, proxyUrl(new URL(raw, base))); } catch { return m; }
  });
}

function rewriteHtml(html: string, base: URL) {
  const doc = parse(html) as any;
  const walk = (node: any) => {
    if (node.attrs) {
      for (const attr of node.attrs) {
        const name = attr.name.toLowerCase();
        if (["href","src","action","poster","data"].includes(name)) {
          const raw = attr.value.trim();
          if (!raw || /^(data:|blob:|javascript:|mailto:|tel:|#)/i.test(raw)) continue;
          try { attr.value = proxyUrl(new URL(raw, base)); } catch {}
        } else if (name === "srcset") {
          attr.value = attr.value.split(",").map((part: string) => {
            const bits = part.trim().split(/\s+/);
            try { bits[0] = proxyUrl(new URL(bits[0], base)); } catch {}
            return bits.join(" ");
          }).join(", ");
        } else if (name === "style") {
          attr.value = rewriteCss(attr.value, base);
        }
      }
    }
    if (node.tagName === "style" && node.childNodes) {
      for (const child of node.childNodes) if (child.nodeName === "#text") child.value = rewriteCss(child.value || "", base);
    }
    if (node.childNodes) node.childNodes.forEach(walk);
    if (node.content) walk(node.content);
  };
  walk(doc);
  return serialize(doc);
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url");
  if (!raw) return new Response("Mangler parameteren ?url=", { status: 400 });
  let target: URL;
  try { target = new URL(raw); await validateTarget(target); }
  catch (e) { return new Response(e instanceof Error ? e.message : "Ugyldig adresse", { status: 400 }); }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const upstream = await fetch(target, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; SurfProxy/1.0)",
        "accept": req.headers.get("accept") || "*/*",
        "accept-language": req.headers.get("accept-language") || "en-US,en;q=0.9"
      },
      cache: "no-store"
    });

    const finalUrl = new URL(upstream.url || target.toString());
    await validateTarget(finalUrl);
    const contentType = upstream.headers.get("content-type") || "application/octet-stream";
    const headers = new Headers();
    headers.set("x-surfproxy-upstream-status", String(upstream.status));
    headers.set("cache-control", "no-store");
    headers.set("x-content-type-options", "nosniff");

    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (HOP_HEADERS.has(lower) || ["content-security-policy","content-security-policy-report-only","x-frame-options","strict-transport-security","set-cookie","location"].includes(lower)) return;
      headers.set(key, value);
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get("location");
      if (location) {
        try { headers.set("location", proxyUrl(new URL(location, finalUrl))); } catch {}
      }
    }

    if (/text\/html/i.test(contentType)) {
      const text = await upstream.text();
      if (Buffer.byteLength(text, "utf8") > MAX_BYTES) return new Response("Siden er for stor for denne proxyen.", { status: 413 });
      headers.set("content-type", "text/html; charset=utf-8");
      headers.delete("content-length");
      return new Response(rewriteHtml(text, finalUrl), { status: upstream.status, headers });
    }

    if (/text\/css/i.test(contentType)) {
      const text = await upstream.text();
      if (Buffer.byteLength(text, "utf8") > MAX_BYTES) return new Response("Ressursen er for stor.", { status: 413 });
      headers.set("content-type", "text/css; charset=utf-8");
      return new Response(rewriteCss(text, finalUrl), { status: upstream.status, headers });
    }

    const body = upstream.body;
    if (!body) return new Response(null, { status: upstream.status, headers });
    headers.delete("content-length");
    return new Response(body, { status: upstream.status, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ukjent proxy-feil";
    return new Response(`SurfProxy klarte ikke å hente siden: ${message}`, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
