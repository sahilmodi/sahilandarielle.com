// OAuth sign-in and consent stay on the issuer named in the discovery document.
const upstream = 'https://recipes.sahilandarielle.com';
const metadata = new Set([
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/mcp',
]);

function pick(source, names) {
  const headers = new Headers();
  for (const name of names) {
    if (source.has(name)) headers.set(name, source.get(name));
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const rpc = pathname === '/mcp';
    if (!rpc && !metadata.has(pathname)) return env.ASSETS.fetch(request);
    const allow = rpc ? 'GET, POST, DELETE, OPTIONS' : 'GET, HEAD, OPTIONS';
    if (!allow.split(', ').includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: allow } });
    }

    // Forward only protocol headers. Never send site cookies or follow redirects with a bearer token.
    const headers = pick(request.headers, [
      'accept', 'content-type', 'origin', 'mcp-protocol-version', 'mcp-session-id',
      'last-event-id', 'access-control-request-headers', 'access-control-request-method',
    ]);
    const auth = request.headers.get('authorization');
    if (rpc && /^Bearer /i.test(auth)) headers.set('authorization', auth);
    try {
      const response = await fetch(upstream + pathname, {
        method: request.method,
        headers,
        body: request.body,
        redirect: 'manual',
        cache: 'no-store',
      });
      if (response.status < 300 || response.status >= 400) {
        const output = pick(response.headers, [
          'allow', 'content-type', 'www-authenticate', 'mcp-session-id', 'mcp-protocol-version',
          'access-control-allow-origin', 'access-control-allow-headers', 'access-control-allow-methods',
          'access-control-expose-headers', 'retry-after', 'vary',
        ]);
        output.set('cache-control', 'no-store');
        output.set('x-content-type-options', 'nosniff');
        output.set('content-security-policy', "default-src 'none'; frame-ancestors 'none'; sandbox");
        return new Response(response.body, { status: response.status, headers: output });
      }
    } catch {
      // Never log request bodies, bearer tokens or upstream errors.
    }
    return new Response('Home is temporarily unavailable.', {
      status: 502, headers: { 'cache-control': 'no-store' },
    });
  },
};
