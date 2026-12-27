// DEV (R22-FIGHT-7): the crypt at 360 x 780: one drop of every rank on the floor (with draw calls), the stairs card, the result card, the run
// chest's card and its odds, and the card after a fall. Usage: PORT=5878 OUT=<dir> node e2e/tools/crypt-cards-28dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5878';
const OUT = process.env.OUT ?? 'test-results/crypt-cards';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
await page.waitForTimeout(1500);
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png` }); console.log(n); };
/** A quiet run on floor 2: no enemies, a filled bag. */
const enter = async () => {
  await page.evaluate(async () => {
    const { api, crypt } = window.__ph3d;
    const p0 = api.state.player;
    api.state = { ...api.state, player: { ...p0, seen: { ...p0.seen, 'surprise:crypt': { count: 1, firstSeenAt: 1 } } } };
    await api.forge('basic_sword');
    await api.holdTool('weapon');
    void crypt.askEnter();
  });
  for (let i = 0; i < 8 && !(await page.evaluate(() => window.__ph3d.crypt.active)); i++) { await page.waitForTimeout(1200); const y = page.locator('[data-run="random"], .confirm-yes').first(); if (await y.count()) await y.dispatchEvent('click'); }
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
  await page.waitForSelector('body.in-crypt3d', { timeout: 20000 });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const run = { ...api.state.run, enemies: [], packs: [], drops: [], chests: [], floor: 2, caches: { floor: 2, total: 2, opened: 2, kept: [] } };
    delete run.runes;
    run.bag = { gold: 0, gems: 23, slots: [...[['bone', 7], ['iron_ore', 3], ['crystal', 2]].map(([id, qty]) => ({ kind: 'material', id, qty })), { kind: 'furniture', typeId: 'skull_lamp' }] };
    api.state = { ...api.state, run };
  });
};
const status = (s) => page.evaluate((st) => { const { api } = window.__ph3d; api.state = { ...api.state, run: { ...api.state.run, status: st } }; }, s);
const calls = () => page.evaluate(() => window.__ph3d.crypt.calls?.() ?? window.__ph3d.stage?.renderer.info.render.calls);
await enter();
await page.waitForTimeout(5000);
console.log('calls without drops', await calls());
await page.evaluate(() => {
  const { api } = window.__ph3d;
  const run = api.state.run;
  const p = run.player;
  const kinds = [['bone', 'common'], ['crystal', 'rare'], ['slime_gel', 'ultra_rare'], ['skull_lamp', 'legendary']];
  // Free floor cells around the avatar; a one-slot bag that is full, so nothing is picked up for the picture.
  const U = 32, m = run.map, spots = [];
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
    const x = (c + 0.5) * U, y = (r + 0.5) * U, d = Math.hypot(x - p.x, y - p.y);
    if (m.blocks[r * m.cols + c] === 'floor' && d > 1.6 * U && d < 3.4 * U && spots.every((s) => Math.hypot(s.x - x, s.y - y) > 1.8 * U)) spots.push({ x, y });
  }
  window.__bag = run.bag;
  window.__slots = p.bagSlots;
  run.bag = { gold: 0, gems: 0, slots: [{ kind: 'furniture', typeId: 'skull_lamp' }] };
  p.bagSlots = 1;
  const at = spots.slice(0, 4).map((s, i) => [...kinds[i], s.x - p.x, s.y - p.y]);
  run.drops = at.map(([item, rank, x, y], i) => ({ id: 9000 + i, item, qty: 1, rank, x: p.x + x, y: p.y + y, vx: 0, vy: 0, ageMs: 5000, state: 'rest', full: true }));
  api.state = { ...api.state, run };
});
await page.waitForTimeout(2600);
console.log('calls with 4 drops', await calls());
await shot('1-drops');
// The same spot without the pillars (the look before) and what they cost.
const light = (on) => page.evaluate((v) => { let hit = false; window.__ph3d.crypt.scene.traverse((n) => { if (n.name === 'lootLights') { n.material.visible = v; hit = true; } }); return hit; }, on);
console.log('pillars found', await light(false));
await page.waitForTimeout(500);
console.log('calls with 4 drops, no pillars', await calls());
await shot('1-drops-dark');
await light(true);
await page.evaluate(() => { const { api } = window.__ph3d; const r = api.state.run; api.state = { ...api.state, run: { ...r, drops: [], bag: window.__bag, player: { ...r.player, bagSlots: window.__slots } } }; });
await status('exit_choice');
await page.waitForSelector('.exit-buttons', { timeout: 20000 });
await page.waitForTimeout(700);
await shot('2-stairs');
console.log(await page.evaluate(() => JSON.stringify(['.run-panel', '.rc-foot', '.rc-main'].map((q) => { const n = document.querySelector(q), b = n.getBoundingClientRect(), c = getComputedStyle(n); return [q, b.top, b.bottom, c.padding, c.flexShrink, c.border]; }))));
await page.locator('.exit-buttons .confirm-yes').tap();
await page.waitForSelector('.run-left', { timeout: 20000 });
await page.waitForTimeout(600);
await shot('3-result');
const behind = await page.evaluate(() => [...document.querySelectorAll('.hb3d')].some((n) => n.offsetParent && getComputedStyle(n).visibility === 'visible'));
await page.locator('.run-left .confirm-yes').tap();
await page.waitForSelector('.surprise-card:not([hidden])', { timeout: 40000 });
await page.waitForTimeout(600);
await shot('4-chest');
console.log('fight buttons shown behind the end card', behind);
await page.locator('.surprise-card .sc-btn').first().tap();
await page.waitForTimeout(400);
await shot('5-odds');
await page.locator('.surprise-card .panel-close').tap();
await enter();
await page.waitForTimeout(3000);
await page.evaluate(() => { const { api } = window.__ph3d; const r = api.state.run; api.state = { ...api.state, run: { ...r, lastHitBy: 'skeleton', player: { ...r.player, hp: 0 }, status: 'dead' } }; });
await page.waitForSelector('.run-dead', { timeout: 15000 }).then(() => page.waitForTimeout(600)).then(() => shot('6-fall')).catch((e) => console.log('no fall card', e.message.slice(0, 90)));
await browser.close();
