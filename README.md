# SurfProxy

A fresh browser-like web proxy built with Next.js, designed for deployment on Vercel.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel

1. Create a new GitHub repository or replace the contents of the intended repository with this project.
2. Import the repository in Vercel.
3. Framework preset: Next.js.
4. Build command: `npm run build` (default).
5. Deploy.

Optional environment variables:

- `PROXY_TIMEOUT_MS` — upstream request timeout, default 20000.
- `MAX_RESPONSE_BYTES` — HTML/CSS response size limit, default 15000000.

## Current capabilities

- Multi-tab browser-like interface.
- HTTP/HTTPS GET proxy endpoint.
- HTML URL attribute rewriting for links, images, scripts, forms, and styles.
- CSS `url()` and `@import` rewriting.
- Redirect rewriting and basic checks against private/reserved destination IPs.
- Streams non-HTML assets without buffering the entire response.

## Important limitations

This is a first working baseline, not a full Chromium browser or a production-grade public proxy.

- Vercel Functions do not provide a general-purpose persistent WebSocket tunnel. Sites relying on WebSockets, WebRTC, DRM, service workers, complex authentication, or strict origin checks may not work.
- This version does not yet isolate cookies or LocalStorage per upstream origin. Sites requiring login or persistent browser storage may behave incorrectly.
- JavaScript API calls made with absolute URLs, dynamically constructed URLs, or fetch/XHR are not comprehensively rewritten.
- Some sites block proxying or depend on headers, browser APIs, or same-origin behavior that a server-side proxy cannot reproduce.
- Do not expose this as an unrestricted public proxy without stronger abuse controls, rate limits, DNS pinning, logging policy, and security review. The included destination checks are a basic SSRF mitigation, not a complete guarantee.
- Respect website terms, access controls, copyright, and applicable law.

## Architecture

The browser UI lives in `app/page.tsx`. The proxy endpoint is `app/api/proxy/route.ts`.
