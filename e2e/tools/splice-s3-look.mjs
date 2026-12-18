// SPLICE TREE S2 (18 Dec): the 39 new blocks plus six S1 blocks placed on the land (the land atlas now holds two block pairs per row: every
// one must still be textured, never a plain cube or a neighbour's face), and the Book's new "Block works" tab. One browser, 412 x 915.
// node e2e/tools/splice-s2-look.mjs [port]  -> docs/art-sheets/splice-s2/land-*.png, book-works-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const port = process.argv[2] || '5397';
const OUT = 'docs/art-sheets/splice-s3';
mkdirSync(OUT, { recursive: true });
const IDS = ['stone_bricks', 'parquet', 'carved_stone', 'porcelain', 'weathered_planks',
  'madder', 'weld', 'woad', 'marigold', 'sap_green', 'mulberry', 'gall_ink', 'red_plaster', 'yellow_plaster', 'blue_plaster', 'orange_plaster', 'green_plaster', 'purple_plaster', 'black_plaster', 'red_planks', 'yellow_planks', 'blue_planks', 'orange_planks', 'green_planks', 'purple_planks', 'tarred_planks', 'yellow_rug', 'blue_rug', 'orange_rug', 'green_rug', 'purple_rug', 'black_rug', 'yellow_roof_tiles', 'blue_roof_tiles', 'orange_roof_tiles', 'green_roof_tiles', 'purple_roof_tiles', 'black_roof_tiles', 'red_porcelain', 'yellow_porcelain', 'blue_porcelain', 'orange_porcelain', 'green_porcelain', 'purple_porcelain', 'black_porcelain'];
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
// 45 blocks in rows of 5 in front of the avatar (one high), a gap between, so each reads on its own.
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
    const x = Math.floor(f.x) - 4 + 2 * (i % 5);
    const z = Math.floor(f.z) + 2 + 2 * Math.floor(i / 5);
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
for (const [k, dz] of [['near', 5], ['far', 13]]) {
  await page.evaluate(({ f, dz }) => Promise.race([window.__ph3d.realm.e2e.walkNear(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z) + dz), new Promise((ok) => setTimeout(ok, 8000))]), { f: home, dz });
  await page.evaluate(() => window.__ph3d.realm.zoom(1.4));
  await wait(3000);
  await page.screenshot({ path: `${OUT}/land-${k}.png` });
}
// The Book: the new "Block works" tab after a few S1 and S2 blocks were found.
await page.evaluate(async () => {
  await window.__ph3d.api.grantGuide(0, { stone_bricks: 1, red_plaster: 1, blue_porcelain: 1, tarred_planks: 1, green_rug: 1, madder: 1, marigold: 1 });
});
const opened = await page.evaluate(() => {
  const t = document.querySelector('[aria-label^="Book"]');
  if (!t) return 'no book tile';
  t.click();
  return 'ok';
});
await wait(1200);
const tabbed = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.book-panel button, .book-panel [role="tab"]')].find((e) => /block works/i.test(e.getAttribute('aria-label') ?? e.title ?? e.textContent ?? ''));
  if (!b) return 'no works tab';
  b.click();
  return 'ok';
});
await wait(1000);
console.log('book', opened, tabbed, await page.evaluate(() => [document.querySelectorAll('.book-works-rule').length, document.querySelectorAll('.book-works-cell').length]));
await page.screenshot({ path: `${OUT}/book-works-top.png` });
await page.evaluate(() => [...document.querySelectorAll('.book-works-family')].at(-1)?.scrollIntoView({ block: 'start' }));
await wait(500);
await page.screenshot({ path: `${OUT}/book-works-dyed.png` });
await page.evaluate(() => document.querySelector('.book-works-cell:not(.unseen)')?.click());
await wait(600);
await page.screenshot({ path: `${OUT}/book-works-sheet.png` });
log.length && console.log(log.slice(0, 5));
await b.close();
