// THE BREWING TUB (27 Dec) beside the player's doll in the real tavern at 360 x 780: empty, busy, ready, and busy from four sides; the view as a
// player has it, and one close by.   node e2e/tools/brew-tub-27dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5611', out = 'tools/out/brew-tub'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 150000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const set = async (state) => {
    await page.evaluate(async (state) => {
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      const barrelUid = s.items.find((i) => i.typeId === 'brewing_barrel').uid;
      // The test clock is the page's own: half way, or done.
      const readyAt = Date.now() + (state === 'ready' ? -5 : 60000);
      api.commit({ ...s, tavern: { ...s.tavern, brews: state === 'empty' ? [] : [{ barrelUid, drink: 'root_ale', readyAt, ms: 120000 }] } });
      await tavern.store.refresh();
    }, state);
    await page.waitForTimeout(3000);
  };
  await set('empty');
  await page.evaluate(async () => {
    const { api, me } = window.__ph3d;
    const i = api.state.items.find((x) => x.typeId === 'brewing_barrel');
    for (const [dx, dy] of [[-34, 30], [34, 30], [0, 36], [-20, 58]]) {
      const p = await api.walk({ x: i.x + dx, y: i.y + dy });
      if (p) return me.follow(p, null, false);
    }
  });
  await page.waitForTimeout(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 25000 });
  await page.addStyleTag({ content: '#ui{opacity:0!important}' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/speler.png` });
  await page.evaluate(() => window.__ph3d.rig.zoomBy(2));
  await page.waitForTimeout(1200);
  for (const s of ['empty', 'busy', 'ready']) {
    await set(s);
    await page.screenshot({ path: `${out}/${s}.png` });
  }
  await set('empty');
  for (const y of [90, 180, 270]) {
    await page.evaluate(() => { const r = window.__ph3d.rig; r.rotate(Math.PI / 2); r.rotateEnd(); });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${out}/empty-${y}.png` });
  }
} catch (e) { errors.push(String(e)); await page.screenshot({ path: `${out}/fail.png` }); }
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
