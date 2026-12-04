import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker, { handle } from '../worker.js';

const realFetch = globalThis.fetch;
let calls;

beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response('{"ok":true,"result":{"id":1}}', {
      status: 200,
      headers: { 'content-type': 'application/json', 'content-encoding': 'gzip', 'content-length': '999' },
    });
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

test('forwards path and query to api.telegram.org', async () => {
  const response = await handle(new Request('https://proxy.example/bot123:ABC/getUpdates?offset=5&timeout=30'));
  assert.equal(calls[0].url, 'https://api.telegram.org/bot123:ABC/getUpdates?offset=5&timeout=30');
  assert.equal(calls[0].init.method, 'GET');
  assert.deepEqual(await response.json(), { ok: true, result: { id: 1 } });
});

test('forwards POST bodies and content-type', async () => {
  const body = JSON.stringify({ chat_id: 1, text: 'سلام' });
  await handle(
    new Request('https://proxy.example/bot123:ABC/sendMessage', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    }),
  );
  const { init } = calls[0];
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.get('content-type'), 'application/json');
  assert.equal(await new Response(init.body).text(), body);
});

test('does not forward cookies, client IPs or auth headers', async () => {
  await handle(
    new Request('https://proxy.example/bot1:A/getMe', {
      headers: {
        cookie: 'a=b',
        authorization: 'secret',
        'x-forwarded-for': '1.2.3.4',
        'cf-connecting-ip': '1.2.3.4',
        'x-real-ip': '1.2.3.4',
        accept: 'application/json',
      },
    }),
  );
  const sent = [...calls[0].init.headers.keys()];
  assert.deepEqual(sent, ['accept']);
});

test('drops response headers that no longer match the body', async () => {
  const response = await handle(new Request('https://proxy.example/bot1:A/getMe'));
  assert.equal(response.headers.get('content-encoding'), null);
  assert.equal(response.headers.get('content-length'), null);
  assert.equal(response.headers.get('content-type'), 'application/json');
});

test('keeps Telegram error status codes', async () => {
  globalThis.fetch = async () => new Response('{"ok":false,"error_code":401}', { status: 401 });
  const response = await handle(new Request('https://proxy.example/botBAD/getMe'));
  assert.equal(response.status, 401);
});

test('root path answers without calling Telegram', async () => {
  const response = await handle(new Request('https://proxy.example/'));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
  assert.equal(calls.length, 0);
});

test('rejects methods Telegram does not use', async () => {
  const response = await handle(new Request('https://proxy.example/bot1:A/getMe', { method: 'DELETE' }));
  assert.equal(response.status, 405);
  assert.equal(calls.length, 0);
});

test('returns a Telegram-shaped 502 when Telegram is unreachable', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('fetch failed');
  };
  const response = await handle(new Request('https://proxy.example/bot1:A/getMe'));
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.ok, false);
  assert.equal(body.error_code, 502);
});

test('ACCESS_KEY: wrong or missing key gives 404 and never reaches Telegram', async () => {
  const env = { ACCESS_KEY: 's3cret' };
  for (const path of ['/bot1:A/getMe', '/wrong/bot1:A/getMe', '/s3cretX/bot1:A/getMe']) {
    const response = await handle(new Request(`https://proxy.example${path}`), env);
    assert.equal(response.status, 404, path);
  }
  assert.equal(calls.length, 0);
});

test('ACCESS_KEY: correct key is stripped before forwarding', async () => {
  await handle(new Request('https://proxy.example/s3cret/bot1:A/getMe?x=1'), { ACCESS_KEY: 's3cret' });
  assert.equal(calls[0].url, 'https://api.telegram.org/bot1:A/getMe?x=1');
});

test('UPSTREAM_HOST overrides the target and is validated', async () => {
  await handle(new Request('https://proxy.example/v1/x'), { UPSTREAM_HOST: 'example.org' });
  assert.equal(calls[0].url, 'https://example.org/v1/x');
  const bad = await handle(new Request('https://proxy.example/v1/x'), { UPSTREAM_HOST: 'evil.com/path?x=' });
  assert.equal(bad.status, 500);
  assert.equal(calls.length, 1);
});

test('does not follow redirects', async () => {
  await handle(new Request('https://proxy.example/bot1:A/getMe'));
  assert.equal(calls[0].init.redirect, 'manual');
});

test('default export is a Cloudflare module worker', async () => {
  const response = await worker.fetch(new Request('https://proxy.example/'), {});
  assert.equal(response.status, 200);
});

test('ACCESS_KEY that would need URL encoding is rejected instead of locking everyone out silently', async () => {
  for (const key of ['my key', 'a/b', '..', 'کلید']) {
    const response = await handle(new Request('https://proxy.example/bot1:A/getMe'), { ACCESS_KEY: key });
    assert.equal(response.status, 500, key);
  }
  assert.equal(calls.length, 0);
});
