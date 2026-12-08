# Webproxy – et læringsprosjekt

En enkel webproxy laget med **Next.js** (React + Node.js). Den har to moduser:

- **Læringsmodus** (`/`): Du skriver inn en adresse, proxyen henter siden, og
  nettsiden viser alt som skjedde underveis: statuskoder, omdirigeringer,
  headere og innhold.
- **Surfemodus** (`/surf`): Du ser og bruker selve nettsiden, i fullskjerm
  hvis du vil, med klikkbare lenker og søk. Alt går gjennom proxyen.
  Skriver du et ord i adressefeltet, søker den på norsk Wikipedia.

```
Nettleseren din  ──►  Proxyen (server)  ──►  Nettstedet
                 ◄──                    ◄──
```

## Filene

| Fil | Hva den gjør | Kjører hvor? |
| --- | --- | --- |
| `lib/config.js` | Innstillinger: godkjentlisten, startside, tidsgrenser, maks størrelse | Serveren |
| `lib/hent.js` | **Selve hentingen**, felles for begge modusene: godkjentliste, omdirigeringer, tidsgrense | Serveren |
| `lib/omskriv.js` | Skriver om alle adresser i HTML og CSS så de går gjennom proxyen, og fjerner JavaScript | Serveren |
| `lib/proxyUrl.js` | Gjør ekte adresser om til proxy-adresser og tilbake | Begge |
| `app/api/proxy/route.js` | Læringsproxyen: henter og svarer med JSON om alt som skjedde | Serveren |
| `app/api/vis/route.js` | Surfeproxyen: henter, skriver om og sender selve siden | Serveren |
| `app/page.js` + `app/ProxyApp.js` | Læringsmodusen | Server + nettleser |
| `app/surf/page.js` + `app/surf/SurfApp.js` | Surfemodusen: adresselinje, knapper, fullskjerm og `<iframe>` | Server + nettleser |
| `app/layout.js` | Rammen rundt sidene (`<html>`, tittel) | Serveren |
| `app/globals.css` | Utseendet | Nettleseren |

## Slik virker surfemodusen

1. Siden vises i en `<iframe>` (et «vindu i vinduet») som henter
   `/api/vis?url=https://no.wikipedia.org/wiki/Oslo`.
2. Proxyen henter siden og **skriver om alle adresser** i den: lenker,
   bilder, stilark og skjemaer peker nå til `/api/vis?url=...`. Når du klikker,
   går du derfor via proxyen igjen.
3. **All JavaScript fjernes**, og nettleseren får beskjed (Content-Security-Policy)
   om aldri å kjøre skript fra disse sidene. Da kan kode fra andre nettsteder ikke
   kjøre på ditt domene. Ulempen er at sider som trenger JavaScript, ikke virker
   ordentlig. Wikipedia fungerer fint uten.
4. Omdirigeringer sendes videre til nettleseren, så adressefeltet alltid viser
   hvor du faktisk er.
5. Bare vanlige lenker og søk (GET) støttes, ikke innlogging og andre skjemaer
   som sender inn data (POST).

## Kjøre på din egen maskin

Du trenger [Node.js](https://nodejs.org) versjon 20.9 eller nyere.

```bash
npm install
npm run dev
```

Åpne så <http://127.0.0.1:3000> i nettleseren.

## Godkjentlisten

Proxyen henter bare fra nettstedene i `GODKJENTE_NETTSTEDER` i
`lib/config.js`, i begge modusene, og også for bilder og stilark. Den sjekker også **hver** omdirigering, så en godkjent side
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
- Surfemodus: vis hvor mange forespørsler én side førte til (bilder, CSS …).
