// ─────────────────────────────────────────────────────────────
//  PROXY-ADRESSER
//  Små hjelpefunksjoner som brukes både på serveren og i nettleseren.
//
//  Ekte adresse:   https://no.wikipedia.org/wiki/Oslo
//  Proxy-adresse:  /api/vis?url=https%3A%2F%2Fno.wikipedia.org%2Fwiki%2FOslo
// ─────────────────────────────────────────────────────────────

// Lager en proxy-adresse ut fra en ekte adresse.
// Det som står etter # (f.eks. #Historie) beholdes UTENFOR proxy-adressen,
// så nettleseren fortsatt kan hoppe til riktig sted på siden.
export function lagProxyUrl(adresse, godkjentlisteAv = false) {
  let hash = '';
  try {
    const u = new URL(adresse);
    hash = u.hash;
    u.hash = '';
    adresse = u.href;
  } catch {
    /* ugyldig adresse – proxyen gir en feilmelding */
  }
  const parametere = new URLSearchParams({ url: adresse });
  if (godkjentlisteAv) parametere.set('godkjentliste', 'av');
  return `/api/vis?${parametere}${hash}`;
}

// Det motsatte: finner den ekte adressen ut fra en proxy-adresse.
//
// Søkeskjemaer er et spesialtilfelle. Når du søker, lager nettleseren
// selv adressen, f.eks.
//   /api/vis?__proxy_mal=https://no.wikipedia.org/w/index.php&search=Oslo
// Da bygger vi den ekte adressen av «__proxy_mal» + resten av feltene:
//   https://no.wikipedia.org/w/index.php?search=Oslo
export function finnEkteAdresse(proxyAdresse) {
  const u = new URL(proxyAdresse, 'http://proxy.lokal');
  if (u.pathname !== '/api/vis') return null;
  const p = u.searchParams;

  const mal = p.get('__proxy_mal');
  if (mal) {
    try {
      const ekte = new URL(mal);
      ekte.search = '';
      for (const [navn, verdi] of p) {
        if (navn !== '__proxy_mal' && navn !== '__godkjentliste') ekte.searchParams.append(navn, verdi);
      }
      return ekte.href;
    } catch {
      return mal;
    }
  }

  const ekte = p.get('url');
  return ekte ? ekte + u.hash : null;
}

// Ble godkjentlisten bedt skrudd av i denne proxy-adressen?
export function baOmListeAv(proxyAdresse) {
  const p = new URL(proxyAdresse, 'http://proxy.lokal').searchParams;
  return p.get('godkjentliste') === 'av' || p.get('__godkjentliste') === 'av';
}
