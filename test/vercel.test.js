import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { config } from '../api/proxy.js';

const realFetch = globalThis.fetch;
let calls;

beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.ACCESS_KEY;
});

test('runs on the edge runtime', () => {
  assert.equal(config.runtime, 'edge');
});

test('rewritten requests are forwarded with the original path and query', async () => {
  // vercel.json rewrites /bot1:A/getUpdates?offset=3 to /api/proxy?__tgproxy_path=bot1:A/getUpdates&offset=3
  await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/getUpdates&offset=3'));
  assert.equal(calls[0].url, 'https://api.telegram.org/bot1:A/getUpdates?offset=3');
});

test('the root path of the deployment answers without calling Telegram', async () => {
  const response = await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path='));
  assert.equal(response.status, 200);
  assert.equal(calls.length, 0);
});

test('POST bodies survive the rewrite', async () => {
  const body = JSON.stringify({ chat_id: 1, text: 'hi' });
  await handler(
    new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/sendMessage', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    }),
  );
  assert.equal(await new Response(calls[0].init.body).text(), body);
});

test('reads ACCESS_KEY from the environment', async () => {
  process.env.ACCESS_KEY = 'k';
  const denied = await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/getMe'));
  assert.equal(denied.status, 404);
  await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=k/bot1:A/getMe'));
  assert.equal(calls[0].url, 'https://api.telegram.org/bot1:A/getMe');
});

test('long polling timeout is capped so Vercel does not time out', async () => {
  await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/getUpdates&timeout=50&offset=2'));
  assert.equal(calls[0].url, 'https://api.telegram.org/bot1:A/getUpdates?timeout=20&offset=2');
  await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/getUpdates&timeout=10'));
  assert.equal(calls[1].url, 'https://api.telegram.org/bot1:A/getUpdates?timeout=10');
  await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/sendMessage&timeout=50'));
  assert.equal(calls[2].url, 'https://api.telegram.org/bot1:A/sendMessage?timeout=50');
});

test('the path is decoded once and other parameters are forwarded untouched', async () => {
  await handler(new Request('https://my.vercel.app/api/proxy?__tgproxy_path=bot1:A/a%2541+b&x=a~*!'));
  assert.equal(calls[0].url, 'https://api.telegram.org/bot1:A/a%41+b?x=a~*!');
});
