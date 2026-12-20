// Read-only production check. A client-only release can leave the server on an older commit.
// node tools/studio-live.mjs [--client <version.json build>] [--server <server commit>]
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';

async function get(url) {
  const res = await fetch(url, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  assert.equal(res.status, 200, `${url} returned HTTP ${res.status}`);
  return res.text();
}

async function check() {
  const { values } = parseArgs({ options: { client: { type: 'string' }, server: { type: 'string' } } });
  if (values.server !== undefined) assert.match(values.server, /^[0-9a-f]{7,40}$/);
  if (values.client !== undefined) assert.match(values.client, /^[0-9a-f]{16}$/);
  const config = readFileSync(new URL('../shared/src/config/player.ts', import.meta.url), 'utf8');
  const save = Number(config.match(/^export const SAVE_VERSION = (\d+);/m)?.[1]);
  assert.ok(Number.isInteger(save), 'Cannot read local SAVE_VERSION');
  const [html, version, health] = await Promise.all([
    get('https://pocketbarrel.com/'),
    get('https://pocketbarrel.com/version.json').then(JSON.parse),
    get('https://server.pocketbarrel.com/api/health').then(JSON.parse),
  ]);
  console.log(`HTTP 200 • client ${version.build} • server ${health.build} • SAVE ${health.saveVersion} (local ${save})`);
  assert.equal(health.ok, true, 'Server unhealthy');
  assert.equal(health.saveVersion, save, 'Server and checkout SAVE_VERSION differ');
  assert.match(version.build, /^[0-9a-f]{16}$/);
  assert.equal(html.match(/<meta name="pb-build" content="([^"]+)"/)?.[1], version.build,
    'Home page and version.json disagree');
  if (values.client) assert.equal(version.build, values.client, `Expected client build ${values.client}`);
  if (values.server) assert.ok(health.build?.startsWith(values.server), `Expected server commit ${values.server}`);
}

check().catch(error => {
  console.error(error.message, error.cause?.code ?? '');
  process.exitCode = 1;
});
