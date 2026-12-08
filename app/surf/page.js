// Surfemodusen. Denne filen kjører på serveren og sender startadressen
// og innstillingene videre til SurfApp.js, som kjører i nettleseren.

import SurfApp from './SurfApp';
import { kanSkruAvGodkjentliste, STARTSIDE } from '../../lib/config';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Surf – Webproxy',
};

export default async function SurfSide({ searchParams }) {
  const { url } = await searchParams;
  return (
    <SurfApp
      startAdresse={typeof url === 'string' && url ? url : STARTSIDE}
      startside={STARTSIDE}
      kanSkruAv={kanSkruAvGodkjentliste()}
    />
  );
}
