// Denne filen kjører på SERVEREN. Den finner ut om godkjentlisten kan
// skrus av (bare på din egen maskin), og sender det videre til selve
// nettsiden i ProxyApp.js, som kjører i NETTLESEREN.

import ProxyApp from './ProxyApp';
import { GODKJENTE_NETTSTEDER, kanSkruAvGodkjentliste } from '../lib/config';

export const dynamic = 'force-dynamic';

export default function Side() {
  return (
    <ProxyApp
      godkjenteNettsteder={GODKJENTE_NETTSTEDER}
      kanSkruAv={kanSkruAvGodkjentliste()}
    />
  );
}
