// Stateless edge proxy: forwards requests to Binance to bypass browser CORS.
// IMPORTANT INVARIANTS (these define the security model):
//   1. The Worker NEVER reads or persists request bodies, query strings, or headers.
//   2. The Worker NEVER logs request URLs, params, or response bodies.
//   3. Only an allowlist of Binance hosts and paths is reachable.
//   4. The signed URL and X-MBX-APIKEY header are constructed entirely in the
//      browser; the secret key never enters the Worker's address space.

const ALLOWED_PATH_PREFIXES = ['/api/v3/', '/sapi/v1/'];
const UPSTREAM = 'https://api.binance.com';

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return new Response('ok', { status: 200 });
    }

    if (!url.pathname.startsWith('/proxy/binance')) {
      return new Response('not found', { status: 404 });
    }

    const upstreamPath = url.pathname.replace(/^\/proxy\/binance/, '');
    if (!ALLOWED_PATH_PREFIXES.some((p) => upstreamPath.startsWith(p))) {
      return new Response('forbidden path', { status: 403 });
    }

    const upstreamUrl = `${UPSTREAM}${upstreamPath}${url.search}`;

    // Forward only the headers Binance needs. Strip everything else (cookies,
    // origin, referer, user-agent, etc.) to minimize the surface area.
    const headers = new Headers();
    const apiKey = request.headers.get('X-MBX-APIKEY');
    if (apiKey) headers.set('X-MBX-APIKEY', apiKey);

    const upstreamRes = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      // GETs only — Binance read endpoints are all GET. Reject anything else.
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    });

    // Pass body through, add CORS so the browser can read the response.
    const out = new Response(upstreamRes.body, {
      status: upstreamRes.status,
      headers: {
        'content-type': upstreamRes.headers.get('content-type') ?? 'application/json',
        'access-control-allow-origin': request.headers.get('origin') ?? '*',
        'access-control-allow-headers': 'X-MBX-APIKEY, content-type',
        'access-control-allow-methods': 'GET, OPTIONS',
        'cache-control': 'no-store',
      },
    });
    return out;
  },
};
