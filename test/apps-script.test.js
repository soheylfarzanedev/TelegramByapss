import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Loads Code.gs in a sandbox with fake Apps Script services.
function load(properties = {}, fetchImpl) {
  const fetched = [];
  const output = (body) => ({ body, mime: null, setMimeType(m) { this.mime = m; return this; } });
  const sandbox = {
    ContentService: { MimeType: { JSON: 'JSON', TEXT: 'TEXT' }, createTextOutput: output },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => properties[k] ?? null }) },
    UrlFetchApp: {
      fetch(url, options) {
        fetched.push({ url, options });
        if (fetchImpl) return fetchImpl(url, options);
        return { getContentText: () => '{"ok":true,"result":{"id":1}}' };
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), sandbox);
  return { sandbox, fetched };
}

test('forwards pathInfo and query string to Telegram', () => {
  const { sandbox, fetched } = load();
  const out = sandbox.doGet({ pathInfo: 'bot1:A/getUpdates', queryString: 'offset=3&timeout=30' });
  assert.equal(fetched[0].url, 'https://api.telegram.org/bot1:A/getUpdates?offset=3&timeout=30');
  assert.equal(fetched[0].options.method, 'get');
  assert.equal(JSON.parse(out.body).ok, true);
});

test('falls back to the ?path= parameter and removes it from the query', () => {
  const { sandbox, fetched } = load();
  sandbox.doGet({ queryString: 'path=%2Fbot1%3AA%2FgetMe&x=1' });
  assert.equal(fetched[0].url, 'https://api.telegram.org/bot1:A/getMe?x=1');
});

test('forwards POST payload and content type', () => {
  const { sandbox, fetched } = load();
  sandbox.doPost({
    pathInfo: 'bot1:A/sendMessage',
    queryString: '',
    postData: { type: 'application/json', contents: '{"chat_id":1,"text":"hi"}' },
  });
  assert.equal(fetched[0].options.method, 'post');
  assert.equal(fetched[0].options.contentType, 'application/json');
  assert.equal(fetched[0].options.payload, '{"chat_id":1,"text":"hi"}');
});

test('root answers without calling Telegram', () => {
  const { sandbox, fetched } = load();
  const out = sandbox.doGet({ pathInfo: '', queryString: '' });
  assert.equal(JSON.parse(out.body).ok, true);
  assert.equal(fetched.length, 0);
});

test('ACCESS_KEY is required and stripped', () => {
  const { sandbox, fetched } = load({ ACCESS_KEY: 'k' });
  const denied = sandbox.doGet({ pathInfo: 'bot1:A/getMe', queryString: '' });
  assert.equal(JSON.parse(denied.body).error_code, 404);
  assert.equal(fetched.length, 0);
  sandbox.doGet({ pathInfo: 'k/bot1:A/getMe', queryString: '' });
  assert.equal(fetched[0].url, 'https://api.telegram.org/bot1:A/getMe');
});

test('returns a Telegram-shaped 502 when the fetch throws', () => {
  const { sandbox } = load({}, () => {
    throw new Error('boom');
  });
  const out = sandbox.doGet({ pathInfo: 'bot1:A/getMe', queryString: '' });
  assert.deepEqual(JSON.parse(out.body).error_code, 502);
});

test('does not follow redirects and keeps non-2xx bodies', () => {
  const { sandbox, fetched } = load({}, () => ({ getContentText: () => '{"ok":false,"error_code":401}' }));
  const out = sandbox.doGet({ pathInfo: 'botBAD/getMe', queryString: '' });
  assert.equal(fetched[0].options.followRedirects, false);
  assert.equal(fetched[0].options.muteHttpExceptions, true);
  assert.equal(JSON.parse(out.body).error_code, 401);
});

test('malformed ?path= gives a JSON 400 instead of throwing', () => {
  const { sandbox, fetched } = load();
  const out = sandbox.doGet({ queryString: 'path=%E0%A4%A' });
  assert.equal(JSON.parse(out.body).error_code, 400);
  assert.equal(fetched.length, 0);
});

test('multipart uploads are refused with a clear message', () => {
  const { sandbox, fetched } = load();
  const out = sandbox.doPost({
    pathInfo: 'bot1:A/sendPhoto',
    queryString: '',
    postData: { type: 'multipart/form-data; boundary=x', contents: 'binary' },
  });
  assert.equal(JSON.parse(out.body).error_code, 415);
  assert.equal(fetched.length, 0);
});

test('dot segments are refused and special characters stay inside the path', () => {
  const { sandbox, fetched } = load({ ACCESS_KEY: 'k' });
  assert.equal(JSON.parse(sandbox.doGet({ pathInfo: 'k/../x', queryString: '' }).body).error_code, 400);
  sandbox.doGet({ pathInfo: 'k/bot1:A/get?Me#x', queryString: '' });
  assert.equal(fetched[0].url, 'https://api.telegram.org/bot1:A/get%3FMe%23x');
});

test('an ACCESS_KEY that would need URL encoding is rejected', () => {
  const { sandbox, fetched } = load({ ACCESS_KEY: 'my key' });
  assert.equal(JSON.parse(sandbox.doGet({ pathInfo: 'bot1:A/getMe', queryString: '' }).body).error_code, 500);
  assert.equal(fetched.length, 0);
});
