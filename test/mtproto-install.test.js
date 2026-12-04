import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../mtproto/install.sh', import.meta.url));
const run = (...args) => spawnSync('bash', [script, ...args], { encoding: 'utf8' });

test('dry run prints a config and a tg://proxy link without touching anything', () => {
  const result = run('--dry-run', '--ip', '203.0.113.10', '--port', '8443', '--domain', 'example.com');
  assert.equal(result.status, 0, result.stderr);
  const secret = result.stdout.match(/secret=([0-9a-f]+)/)[1];
  // "ee" + 16 random bytes + the front domain in hex
  assert.equal(secret.slice(0, 2), 'ee');
  assert.equal(Buffer.from(secret.slice(34), 'hex').toString(), 'example.com');
  assert.match(result.stdout, /tg:\/\/proxy\?server=203\.0\.113\.10&port=8443&secret=ee[0-9a-f]+/);
  assert.match(result.stdout, /https:\/\/t\.me\/proxy\?server=203\.0\.113\.10&port=8443/);
  assert.match(result.stdout, new RegExp(`secret = "${secret}"`));
});

test('every run generates a different secret', () => {
  const a = run('--dry-run', '--ip', '1.1.1.1').stdout.match(/secret=([0-9a-f]+)/)[1];
  const b = run('--dry-run', '--ip', '1.1.1.1').stdout.match(/secret=([0-9a-f]+)/)[1];
  assert.notEqual(a, b);
});

test('rejects invalid ports and domains', () => {
  for (const args of [['--port', '0'], ['--port', '70000'], ['--port', 'abc'], ['--domain', 'bad domain;rm -rf']]) {
    const result = run('--dry-run', '--ip', '1.1.1.1', ...args);
    assert.notEqual(result.status, 0, args.join(' '));
  }
});

test('docker-compose maps the chosen port to mtg and mounts the config read-only', () => {
  const compose = readFileSync(new URL('../mtproto/docker-compose.yml', import.meta.url), 'utf8');
  assert.match(compose, /\$\{MTG_PORT:-443\}:3128/);
  assert.match(compose, /config\.toml:\/config\.toml:ro/);
});
