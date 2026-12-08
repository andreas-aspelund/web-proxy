# Webproxy – et læringsprosjekt

En enkel webproxy laget med **Next.js** (React + Node.js). Du skriver inn en
adresse, proxyen henter siden for deg, og nettsiden viser alt som skjedde
underveis: statuskoder, omdirigeringer, headere og innhold.

```
Nettleseren din  ──►  Proxyen (server)  ──►  Nettstedet
                 ◄──                    ◄──
```

## Filene

| Fil | Hva den gjør | Kjører hvor? |
| --- | --- | --- |
| `lib/config.js` | Innstillinger: godkjentlisten, tidsgrenser, maks størrelse | Serveren |
| `app/api/proxy/route.js` | **Selve proxyen.** Sjekker adressen, henter siden og sender svaret tilbake | Serveren |
| `app/page.js` | Startsiden. Finner ut om godkjentlisten kan skrus av | Serveren |
| `app/ProxyApp.js` | Nettsiden du ser: skjema, eksempler og resultat | Nettleseren |
| `app/layout.js` | Rammen rundt siden (`<html>`, tittel) | Serveren |
| `app/globals.css` | Utseendet | Nettleseren |

## Kjøre på din egen maskin

Du trenger [Node.js](https://nodejs.org) versjon 20.9 eller nyere.

```bash
npm install
npm run dev
```

Åpne så <http://127.0.0.1:3000> i nettleseren.

## Godkjentlisten

Proxyen henter bare fra nettstedene i `GODKJENTE_NETTSTEDER` i
`lib/config.js`. Den sjekker også **hver** omdirigering, så en godkjent side
ikke kan sende proxyen videre til en side som ikke er godkjent.

- **På din egen maskin** (`npm run dev`) kan du skru av godkjentlisten med
  bryteren på siden.
- **På Vercel** er godkjentlisten alltid på. Ellers ville proxyen vært en
  åpen proxy som hvem som helst kunne misbruke.

Vil du legge til et nettsted, skriver du vertsnavnet inn i listen, for
eksempel `'www.example.org'`.

## Legge den ut på Vercel

1. Legg prosjektet i et GitHub-repo.
2. Gå til <https://vercel.com/new>, velg repoet og trykk **Deploy**.
   Vercel kjenner igjen Next.js automatisk, så du trenger ikke endre noen
   innstillinger.

## Ideer til videre utvikling

- Vis hvor lang tid hvert steg i en omdirigering tok.
- Legg til et valg for å sende egne headere (f.eks. `Accept-Language`).
- Støtte for andre metoder enn `GET`, f.eks. `POST` til `httpbin.org/post`.
- Cache: lagre svar en stund og vis forskjellen i tid.
- Logg alle forespørsler og vis en historikk.
