export async function GET() {
  return new Response("Vanlig proxy er midlertidig deaktivert.", { status: 503, headers: { "cache-control": "no-store" } });
}
