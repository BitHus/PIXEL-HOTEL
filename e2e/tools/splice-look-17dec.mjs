// SPLICE TREE art pass 17 Dec: the 24 splice-tree blocks placed on the land (textured from the atlas, never plain cubes) and SPLICE AT ONCE
// (a seed on a young plant: the old plant shrinks, the new one pops in with sparkles; a rare result throws more). One browser, 412 x 915.
// node e2e/tools/splice-look-17dec.mjs [port]  -> docs/art-sheets/splice-tree-s1/land-*.png, splice-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const port = process.argv[2] || '5397';
const OUT = 'docs/art-sheets/splice-tree-s1';
mkdirSync(OUT, { recursive: true });
const IDS = ['sand', 'chalk', 'flint', 'mortar', 'grit', 'lichen', 'stone_bricks', 'granite_bricks', 'sandstone_bricks', 'chalk_bricks', 'flint_wall', 'marble_bricks',
  'polished_stone', 'polished_granite', 'polished_sandstone', 'polished_flint', 'polished_marble', 'mossy_granite', 'mossy_sandstone', 'mossy_chalk',
  'mossy_stone_bricks', 'mossy_granite_bricks', 'granite_tiles', 'chalk_tiles'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const log = [];
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&square=0&hour=11`, { timeout: 240000, waitUntil: 'domcontentloaded' });
await wait(5000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await wait(900);
}
for (let tries = 0; tries < 5; tries++) {
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  // the art check wants plain tops: no midwinter snow cover on the land (look only, this page only)
  await page.evaluate(() => { window.__ph3d.api.getSeason = async () => null; });
  await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
  await wait(6000);
  if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
}
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
await wait(1500);
// 24 blocks in a 6 x 4 grid in front of the avatar (one high), with a gap row so each reads on its own.
const placed = await page.evaluate(async (ids) => {
  const ph = window.__ph3d;
  const r = ph.realm.e2e;
  const f = r.feet;
  const out = [];
  const top = (x, z) => {
    let y = Math.floor(f.y) + 8;
    while (y > 0 && (r.kindAt(x, y, z) === 'air' || r.kindAt(x, y, z) === '')) y--;
    return y;
  };
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const x = Math.floor(f.x) - 3 + 2 * (i % 4);
    const z = Math.floor(f.z) + 2 + 2 * Math.floor(i / 4);
    const m = ph.api.state.player.materials;
    m[id] = (m[id] ?? 0) + 2;
    const y = top(x, z);
    const res = await ph.api.realmPlace({ x, y, z, n: [0, 1, 0] }, id).catch((e) => ({ kind: 'err ' + e }));
    out.push(`${id}:${res?.kind ?? res}${res?.problem ? ':' + res.problem : ''}`);
  }
  await r.resync();
  return out;
}, IDS);
console.log('placed', placed.join(' '));
const home = await page.evaluate(() => ({ ...window.__ph3d.realm.e2e.feet }));
// stand in the middle of the grid (between rows) so the camera centres on it
await page.evaluate((f) => Promise.race([window.__ph3d.realm.e2e.walkNear(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z) + 7), new Promise((ok) => setTimeout(ok, 8000))]), home);
await page.evaluate(() => window.__ph3d.realm.zoom(0.8));
await wait(3000);
await page.screenshot({ path: `${OUT}/land-blocks-day.png` });
await page.evaluate(() => window.__ph3d.realm.zoom(1.5));
await wait(2500);
await page.screenshot({ path: `${OUT}/land-blocks-close.png` });
await page.evaluate((f) => Promise.race([window.__ph3d.realm.e2e.walkNear(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z)), new Promise((ok) => setTimeout(ok, 8000))]), home);
await page.evaluate(() => window.__ph3d.realm.zoom(1));
// SPLICE AT ONCE: two young plants beside the avatar, then a seed on each (a common result and a rare one); frames over 1.2 s.
const spots = await page.evaluate(async () => {
  const ph = window.__ph3d;
  const r = ph.realm.e2e;
  const f = r.feet;
  const m = ph.api.state.player.materials;
  for (const s of ['dirt_seed', 'turnip_seed', 'stone_seed', 'sand_seed', 'chalk_seed']) m[s] = (m[s] ?? 0) + 4;
  const out = [];
  for (let dx = -3; dx <= 3 && out.length < 2; dx++) {
    const x = Math.floor(f.x) + dx;
    const z = Math.floor(f.z) - 2;
    let y = Math.floor(f.y) + 4;
    while (y > 0 && r.kindAt(x, y, z) === 'air') y--;
    const k = r.kindAt(x, y, z);
    if (k !== 'grass' && k !== 'dirt') continue;
    const res = await ph.api.realmPlant({ x, y, z }, 'dirt_seed').catch(() => null);
    if (res?.kind === 'planted') out.push({ x, y, z });
    else dx++;
  }
  await r.resync();
  return out;
});
console.log('young plants', JSON.stringify(spots));
const clip = async (s) => {
  const m = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), s);
  return { x: Math.max(0, Math.min(412 - 240, m.x - 120)), y: Math.max(0, Math.min(915 - 240, m.y - 170)), width: 240, height: 240 };
};
const pairs = [['turnip_seed', 'common'], ['stone_seed', 'rare']];
for (let i = 0; i < spots.length; i++) {
  const s = spots[i];
  const [seed, tag] = pairs[i];
  await wait(1200);
  const c = await clip(s);
  await page.screenshot({ path: `${OUT}/splice-${tag}-0-before.png`, clip: c });
  const kind = await page.evaluate(({ s, seed }) => window.__ph3d.realm.e2e.spliceAt(s.x, s.y, s.z, seed), { s, seed });
  console.log('splice', seed, kind);
  for (let f = 1; f <= 6; f++) {
    await wait(110);
    await page.screenshot({ path: `${OUT}/splice-${tag}-${f}.png`, clip: c });
  }
  await wait(900);
  await page.screenshot({ path: `${OUT}/splice-${tag}-9-after.png`, clip: c });
}
// The Book's Splice tab: the Block works rule card (book-works classes), after three worked blocks were found.
await page.evaluate(async () => {
  await window.__ph3d.api.grantGuide(0, { stone_bricks: 1, polished_stone: 1, mossy_granite: 1 });
});
const opened = await page.evaluate(() => {
  const t = document.querySelector('[aria-label^="Book"]');
  if (!t) return 'no book tile';
  t.click();
  return 'ok';
});
await wait(1200);
const tabbed = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.book-panel button, .book-panel [role="tab"]')].find((e) => /splice/i.test(e.getAttribute('aria-label') ?? e.title ?? e.textContent ?? ''));
  if (!b) return 'no splice tab';
  b.click();
  return 'ok';
});
await wait(1000);
console.log('book', opened, tabbed, await page.evaluate(() => document.querySelectorAll('.book-works-rule').length));
await page.evaluate(() => document.querySelector('.book-works')?.scrollIntoView({ block: 'center' }));
await wait(500);
await page.screenshot({ path: `${OUT}/book-works.png` });
log.length && console.log(log.slice(0, 5));
await b.close();
