// VISITORS 23 DEC: the before / after sheet of what townsfolk and guests wear, 360 x 780 (Midwinter forced). The tavern guests are STAGED.
// node e2e/tools/visitors-23dec.mjs <port> <outdir> [town,row,game]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5866', out = 'tools/out/visitors', what = 'town,row,game'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const base = `http://127.0.0.1:${port}`;
const errors = [];
const open = async (size, touch) => {
  const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  return page;
};
try {
  if (what.includes('town')) {
    const page = await open({ width: 360, height: 780 }, false);
    await page.goto(`${base}/three-town.html?season=midwinter&run=4`, { timeout: 120000 });
    await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 120000 });
    // Same page, same seeds, same order: before and after show the same people on the same spots.
    for (const [name, at, yaw] of [['plaza', [28, 22], 45], ['market', [31, 10], 45], ['quay', [11, 23], 45], ['pair', [29, 23], 225], ['pair-90', [29, 23], 135], ['quay-pair', [10, 23], 315]]) {
      await page.evaluate((o) => window.__town.shot(o), { at, yaw, zoom: 1.2 });
      await page.screenshot({ path: `${out}/town-${name}.png` });
      console.log(name, JSON.stringify(await page.evaluate(() => ({ calls: window.__town.info().calls, tris: window.__town.info().triangles }))));
    }
    await page.close();
  }
  if (what.includes('row')) {
    for (const yaw of [45, 225]) {
      const page = await open({ width: 1280, height: 620 }, false);
      await page.goto(`${base}/three-avatars.html?rows=visitors&zoom=70&yaw=${yaw}`, { timeout: 120000 });
      await page.waitForTimeout(5000);
      await page.screenshot({ path: `${out}/row-${yaw}.png` });
      await page.close();
    }
  }
  if (what.includes('game')) {
    const page = await open({ width: 360, height: 780 }, true);
    await page.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    });
    await page.goto(`${base}/three.html?e2e&stage=0&season=midwinter&hour=13`, { timeout: 120000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
    await page.getByText('Open my tavern', { exact: true }).tap();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await page.waitForTimeout(2500);
    const shared = `${process.cwd().replaceAll('\\', '/')}/shared/src/index.ts`;
    await page.evaluate(async (path) => {
      const api = window.__ph3d.api;
      const { guestLook } = await import(`/@fs/${path}`);
      const s = api.state;
      const regular = { 9: 'hob_wicket', 10: 'maudie_fenn', 11: 'tam_rook' };
      const guests = Array.from({ length: 12 }, (_, i) => ({
        id: -101 - i, kind: 'fair', look: guestLook(-101 - i), x: 70 + (i % 4) * 52, y: 300 + Math.floor(i / 4) * 44, facing: 'down', path: [], speed: 72, phase: 'eat', groupId: -101 - i,
        seat: null, seated: false, tolerance: 1, waitMs: 600000, patienceMs: 600000, warned: false, talkInMs: 600000, sipInMs: 600000, reaction: null, order: null, ...(regular[i] ? { regular: regular[i] } : {}),
      }));
      api.commit({ ...s, tavern: { ...s.tavern, guests, serveQueue: [], nextGuestInMs: 600000 } });
      api.emitTavern({ t: 'guests', guests });
    }, shared);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/game-tavern.png` });
    await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern'));
    await page.waitForTimeout(7000);
    await page.screenshot({ path: `${out}/game-square.png` });
    await page.close();
  }
} catch (e) { errors.push(String(e).slice(0, 400)); }
console.log('errors', JSON.stringify(errors));
await browser.close();
