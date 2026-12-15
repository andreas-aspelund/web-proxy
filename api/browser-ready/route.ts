export const dynamic = 'force-dynamic';
export async function GET() {
  let ready = false;
  try {
    const response = await fetch('https://surfproxy-browser-v4.fly.dev/ping', {cache:'no-store', redirect:'manual', signal: AbortSignal.timeout(5000)});
    ready = response.status === 200 && (await response.text()).trim() === 'OK';
  } catch { /* machine may still be starting */ }
  return Response.json({ready}, {headers:{'Cache-Control':'no-store'}});
}
