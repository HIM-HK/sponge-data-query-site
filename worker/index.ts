interface Env {
  ALLOWED_ORIGIN: string;
}

const endpointAllowlist = new Set(['userinfo', 'liveroom', 'archives', 'videoinfo', 'replies']);

function corsHeaders(origin: string, allowedOrigin: string): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  });
  if (origin === allowedOrigin) headers.set('Access-Control-Allow-Origin', allowedOrigin);
  return headers;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin, env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405, headers });

    const endpoint = requestUrl.pathname.match(/^\/api\/bilibili\/([^/]+)\/?$/)?.[1];
    if (!endpoint || !endpointAllowlist.has(endpoint)) {
      return Response.json({ error: 'Unknown Bilibili endpoint' }, { status: 404, headers });
    }

    const upstreamUrl = new URL(`https://uapis.cn/api/v1/social/bilibili/${endpoint}`);
    upstreamUrl.search = requestUrl.search;

    try {
      const upstream = await fetch(upstreamUrl, { headers: { Accept: 'application/json' } });
      const responseHeaders = new Headers(headers);
      responseHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/json; charset=utf-8');
      responseHeaders.set('Cache-Control', 'no-store');
      return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
    } catch {
      return Response.json({ error: 'Unable to reach the Bilibili API upstream' }, { status: 502, headers });
    }
  },
};