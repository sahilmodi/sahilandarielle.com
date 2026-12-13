import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../worker.mjs';

const base = 'https://sahilandarielle.com';
const endpoint = base + '/mcp';
const origin = 'https://recipes.sahilandarielle.com';
const assets = { ASSETS: { fetch: (req) => new Response('static ' + new URL(req.url).pathname) } };

test('only the exact MCP and resource metadata paths reach the private service', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected'); });
  for (const path of ['/', '/wedding/', '/mcp/', '/mcp/subpath', '/api/state', '/connect', '/token',
    '/authorize', '/register', '/.well-known/oauth-protected-resource/other', '/mcp%2Fother']) {
    const res = await worker.fetch(new Request(base + path), assets);
    assert.equal(await res.text(), 'static ' + path);
  }
  assert.equal((await worker.fetch(new Request(endpoint, { method: 'PUT' }), assets)).status, 405);
  assert.equal(upstream.mock.callCount(), 0);
});

test('MCP preserves JSON-RPC and its challenge without forwarding cookies or query parameters', async (t) => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const challenge = 'Bearer resource_metadata="' + base + '/.well-known/oauth-protected-resource/mcp"';
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response('unauthorized', {
    status: 401, headers: { 'WWW-Authenticate': challenge, 'Set-Cookie': 'private=1' },
  }));
  const res = await worker.fetch(new Request(endpoint + '?target=ignored', {
    method: 'POST', body,
    headers: { Cookie: 'id=secret', Authorization: 'Bearer test', 'X-Forwarded-Host': 'example.net',
      'MCP-Protocol-Version': '2025-11-25', 'Content-Type': 'application/json', Origin: 'https://chatgpt.com' },
  }), assets);
  const [url, options] = upstream.mock.calls[0].arguments;
  assert.equal(url, origin + '/mcp');
  assert.equal(options.redirect, 'manual');
  assert.equal(options.headers.has('cookie'), false);
  assert.equal(options.headers.has('x-forwarded-host'), false);
  assert.equal(options.headers.get('authorization'), 'Bearer test');
  assert.equal(options.headers.get('mcp-protocol-version'), '2025-11-25');
  assert.equal(options.headers.get('origin'), 'https://chatgpt.com');
  assert.equal(await new Response(options.body).text(), body);
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('www-authenticate'), challenge);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.has('set-cookie'), false);
});

test('metadata is public and does not inherit credentials', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({ resource: endpoint }));
  for (const suffix of ['', '/mcp']) {
    const path = '/.well-known/oauth-protected-resource' + suffix;
    const res = await worker.fetch(new Request(base + path, { headers: { Authorization: 'Bearer ignored' } }), assets);
    assert.equal((await res.json()).resource, endpoint);
    const [url, options] = upstream.mock.calls.at(-1).arguments;
    assert.equal(url, origin + path);
    assert.equal(options.headers.has('authorization'), false);
    const bad = await worker.fetch(new Request(base + path, { method: 'POST' }), assets);
    assert.equal(bad.status, 405);
  }
});

test('no redirects or upstream exceptions escape', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://example.net'));
  const request = new Request(endpoint);
  assert.equal((await worker.fetch(request, assets)).status, 502);
  upstream.mock.mockImplementation(() => { throw new Error('private error'); });
  const response = await worker.fetch(request, assets);
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /private/);
});
