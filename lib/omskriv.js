// ─────────────────────────────────────────────────────────────
//  OMSKRIVING AV NETTSIDER
//
//  For at du skal kunne klikke rundt på en side SOM GÅR GJENNOM
//  PROXYEN, må alle adresser i siden peke tilbake til proxyen.
//
//    Før:   <a href="/wiki/Bergen">
//    Etter: <a href="/api/vis?url=https%3A%2F%2Fno.wikipedia.org%2Fwiki%2FBergen">
//
//  Samtidig fjerner vi all JavaScript, så kode fra andre nettsteder
//  aldri kjører på ditt domene.
// ─────────────────────────────────────────────────────────────

import * as cheerio from 'cheerio';
import { lagProxyUrl } from './proxyUrl';

// Skriver om ÉN adresse. «base» er adressen til siden vi står på,
// som trengs for å forstå relative adresser som «/wiki/Bergen».
function omskrivAdresse(verdi, base, listeAv) {
  if (verdi == null) return verdi;
  const v = verdi.trim();

  // Disse lar vi være: tomme, #hopp-på-siden, innebygde data, e-post …
  if (v === '' || v.startsWith('#') || /^(data|mailto|tel|blob|about):/i.test(v)) return verdi;
  // javascript:-lenker gjøres ufarlige.
  if (/^javascript:/i.test(v)) return '#';

  let ekte;
  try {
    ekte = new URL(v, base); // gjør relative adresser absolutte
  } catch {
    return verdi;
  }
  if (ekte.protocol !== 'http:' && ekte.protocol !== 'https:') return verdi;
  return lagProxyUrl(ekte.href, listeAv);
}

// srcset ser slik ut: "bilde.png 1x, bilde-stor.png 2x"
function omskrivSrcset(srcset, base, listeAv) {
  return srcset
    .split(',')
    .map((del) => {
      const [adresse, ...beskrivelse] = del.trim().split(/\s+/);
      return [omskrivAdresse(adresse, base, listeAv), ...beskrivelse].join(' ');
    })
    .join(', ');
}

// Skriver om adresser i CSS: url(...) og @import "..."
export function omskrivCss(css, base, listeAv) {
  return css
    .replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (hele, _fnutt, adresse) => {
      const ny = omskrivAdresse(adresse, base, listeAv);
      return ny === adresse ? hele : `url("${ny}")`;
    })
    .replace(/@import\s+(['"])([^'"]+)\1/gi, (hele, _fnutt, adresse) => {
      const ny = omskrivAdresse(adresse, base, listeAv);
      return ny === adresse ? hele : `@import "${ny}"`;
    });
}

// Hvilke attributter som inneholder adresser, for hvilke elementer.
const ADRESSE_ATTRIBUTTER = [
  ['a, area, link', 'href'],
  ['img, source, video, audio, track, iframe, input', 'src'],
  ['video', 'poster'],
  ['image, use', 'href'], // SVG
  ['image, use', 'xlink:href'], // SVG (gammel skrivemåte)
];

export function omskrivHtml(html, sideUrl, listeAv) {
  // scriptingEnabled: false gjør at innholdet i <noscript> leses som
  // vanlig HTML (siden vi uansett ikke kjører JavaScript).
  const $ = cheerio.load(html, { scriptingEnabled: false });

  // <base href="..."> endrer hva relative adresser regnes ut fra.
  let base = sideUrl;
  const baseHref = $('base[href]').first().attr('href');
  if (baseHref) {
    try {
      base = new URL(baseHref, sideUrl);
    } catch {
      /* ignorer ugyldig base */
    }
  }
  $('base').remove();

  // ── 1. Fjern alt som kan kjøre kode ─────────────────────────
  $('script, object, embed, applet').remove();
  $('link[rel~="modulepreload"], link[rel~="manifest"], link[rel~="serviceworker"]').remove();
  $('link[rel~="preload"][as="script"]').remove();

  // <noscript> vises bare når JavaScript er av – og det er det jo nå.
  $('noscript').each((_, el) => {
    $(el).replaceWith($(el).contents());
  });

  // Fjern onclick, onload osv. fra ALLE elementer, og noen andre
  // attributter som ville skapt trøbbel:
  //  - target: lenker skal åpnes i proxyen, ikke i en ny fane
  //  - integrity: en «sjekksum» av filen. Den stemmer ikke lenger
  //    når vi har skrevet om innholdet, så nettleseren ville nektet.
  $('*').each((_, el) => {
    for (const navn of Object.keys(el.attribs ?? {})) {
      if (navn.toLowerCase().startsWith('on') || ['target', 'integrity', 'crossorigin', 'nonce'].includes(navn)) {
        $(el).removeAttr(navn);
      }
    }
  });

  // <meta http-equiv="..."> kan inneholde sikkerhetsregler og
  // automatiske videresendinger.
  $('meta[http-equiv]').each((_, el) => {
    const type = ($(el).attr('http-equiv') ?? '').toLowerCase();
    if (type === 'content-security-policy') {
      $(el).remove();
    } else if (type === 'refresh') {
      // content="5; url=https://..."
      const innhold = $(el).attr('content') ?? '';
      const treff = innhold.match(/^(\s*\d+\s*;\s*url\s*=\s*)(['"]?)(.*?)\2\s*$/i);
      if (treff) $(el).attr('content', treff[1] + omskrivAdresse(treff[3], base, listeAv));
    }
  });

  // ── 2. Skriv om alle adresser ───────────────────────────────
  for (const [velger, attributt] of ADRESSE_ATTRIBUTTER) {
    $(velger).each((_, el) => {
      const verdi = $(el).attr(attributt);
      if (verdi != null) $(el).attr(attributt, omskrivAdresse(verdi, base, listeAv));
    });
  }

  $('img[srcset], source[srcset]').each((_, el) => {
    $(el).attr('srcset', omskrivSrcset($(el).attr('srcset'), base, listeAv));
  });

  // CSS inne i siden: <style>-blokker og style="..."
  $('style').each((_, el) => {
    $(el).text(omskrivCss($(el).text(), base, listeAv));
  });
  $('[style]').each((_, el) => {
    $(el).attr('style', omskrivCss($(el).attr('style'), base, listeAv));
  });

  // ── 3. Skjemaer (f.eks. søkefeltet på Wikipedia) ────────────
  $('form').each((_, el) => {
    const skjema = $(el);
    let mål;
    try {
      mål = new URL(skjema.attr('action') ?? '', base);
    } catch {
      return;
    }
    mål.hash = '';

    const metode = (skjema.attr('method') ?? 'get').toLowerCase();
    if (metode === 'get') {
      // Når et GET-skjema sendes, BYTTER nettleseren ut alt etter «?»
      // i action-adressen med feltene i skjemaet. Derfor kan vi ikke
      // legge den ekte adressen i ?url=. I stedet sender vi den med som
      // et skjult felt, «__proxy_mal». Se finnEkteAdresse() i proxyUrl.js.
      skjema.attr('action', '/api/vis');
      const skjult = $('<input type="hidden" name="__proxy_mal">').attr('value', mål.href);
      skjema.prepend(skjult);
      if (listeAv) skjema.prepend('<input type="hidden" name="__godkjentliste" value="av">');
    } else {
      // POST støttes ikke av proxyen, men adressen skrives om likevel,
      // så du får en forklaring i stedet for å havne på det ekte nettstedet.
      skjema.attr('action', lagProxyUrl(mål.href, listeAv));
    }
  });

  return $.html();
}
