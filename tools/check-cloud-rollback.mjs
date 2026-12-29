// node --import tsx tools/check-cloud-rollback.mjs (requires local release history).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createNewPlayer, toSaveText } from '@pixel-hotel/shared';
import { loadConfig } from '../server/src/config.ts';
import { openDb } from '../server/src/db.ts';
import { createApiServer } from '../server/src/http.ts';
import { getSave } from '../server/src/saves.ts';

async function bundle(old) {
  const result = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import { createCloudSave } from './client/src/api/cloudSave.ts';
      import { createAccountPanel } from './client/src/ui/accountPanel.ts';
      const cloud = window.cloud = createCloudSave({ baseUrl: location.origin }, {
        get: k => localStorage.getItem(k),
        set: (k,v) => { localStorage.setItem(k,v); return true },
        remove: k => localStorage.removeItem(k),
      });
      window.panel = text => createAccountPanel(document.body, {
        cloud, guest: {}, now: Date.now, localSaveText: () => text,
      });
    ` },
    bundle: true, write: false, loader: { '.css': 'empty', '.png': 'dataurl' },
    // This exercises controls only. Vite normally supplies the icon catalogue.
    define: { 'import.meta.glob': 'emptyIcons' }, banner: { js: 'function emptyIcons() { return {} }' },
    plugins: old ? [{ name: 'release', setup(builder) {
      builder.onLoad({ filter: /(?:cloudSave|saveConflict|accountPanel)\.ts$/ }, ({ path }) => ({
        contents: execFileSync('git', ['show', '0f2f365aa:' + relative(process.cwd(), path).replaceAll('\\', '/')], { encoding: 'utf8' }),
        loader: 'ts',
      }));
    } }] : [],
  });
  return result.outputFiles[0].text;
}

const old = await bundle(true);
const current = await bundle(false);
const db = openDb(':memory:');
let now = Date.now();
const config = loadConfig({ PB_GUEST_ACCOUNTS: '1', PB_IP_KEY: 'test-key' });
const server = createApiServer({ config, db, now: () => now });
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
config.allowedOrigins.push(url);
let browser;
try {
  browser = await chromium.launch();
  for (const width of [360, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 780 }, hasTouch: width === 360 });
    await page.route('**/*', route => {
      const target = new URL(route.request().url());
      if (target.origin !== url) return route.abort();
      return target.pathname === '/' ? route.fulfill({ contentType: 'text/html', body: '<body></body>' }) : route.continue();
    });
    await page.goto(url);
    await page.addScriptTag({ content: old });
    assert.equal((await page.evaluate(() => { cloud.setAgeOk(); return cloud.ensureGuest(); })).ok, true);
    const id = db.prepare('SELECT max(id) AS id FROM accounts').get().id;
    const push = text => page.evaluate(t => cloud.pushIfAhead(t), text);
    const state = createNewPlayer(undefined, 0);
    for (let i = 0; i < 2; i++) {
      const text = toSaveText(state, now += 2100);
      assert.deepEqual(await push(text), { ok: true, action: 'uploaded' });
      assert.equal(getSave(db, id).text, text);
    }
    await page.evaluate(() => window.panel(''));
    const sync = page.getByRole('button', { name: 'Sync now' });
    assert.equal(await sync.isVisible(), false);
    await page.reload();
    await page.addScriptTag({ content: current });
    const offline = toSaveText(state, now += 2100);
    await page.context().setOffline(true);
    assert.equal((await push(offline)).error, 'network');
    await page.context().setOffline(false);
    assert.deepEqual(await push(offline), { ok: true, action: 'uploaded' });
    assert.equal(getSave(db, id).text, offline);
    // Different contents at exactly the same timestamp require a choice.
    state.player.wallet.gold++;
    await page.evaluate(text => window.panel(text), toSaveText(state, now));
    if (width === 360) await sync.tap();
    else await sync.click();
    const later = page.getByRole('button', { name: 'Decide later' });
    await later.waitFor({ timeout: 5000 });
    if (width === 360) await later.tap();
    else await later.click();
    await page.getByText('Nothing changed. Tap Sync now to choose later.').waitFor({ timeout: 5000 });
    assert.equal(getSave(db, id).text, offline);
    // Lose the response only after the server has committed the guest upload.
    await page.route(target => target.origin === url && target.pathname === '/api/save', async route => {
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      await route.abort();
    }, { times: 1 });
    const lost = toSaveText(state, now += 2100);
    assert.equal((await push(lost)).error, 'network');
    assert.equal(getSave(db, id).text, lost);
    await page.reload();
    await page.addScriptTag({ content: old });
    const laterSave = toSaveText(state, now += 2100);
    assert.deepEqual(await push(laterSave), { ok: true, action: 'uploaded' });
    assert.equal(getSave(db, id).text, laterSave);
    await page.reload();
    await page.addScriptTag({ content: current });
    assert.deepEqual(await push(toSaveText(state, now += 2100)), { ok: true, action: 'uploaded' });
    console.log(width, 'guest upgrade, manual sync and rollback after lost reply passed');
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
  db.close();
}
