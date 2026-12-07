// RARE BLOCKS 7 DEC: a row of rare+ blocks beside the avatar on the land, day and night, 412 x 915 (phone), plus perf counters before/after.
// node e2e/tools/rare-blocks-7dec.mjs [port=5320] [tag=after]  -> docs/art-sheets/seeds-blocks-7dec/land-<tag>-<day|night>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5320';
const tag = process.argv[3] || 'after';
const OUT = fileURLToPath(new URL('../../docs/art-sheets/seeds-blocks-7dec', import.meta.url));
mkdirSync(OUT, { recursive: true });
const W = 412, H = 915;
const IDS = ['cinder_block', 'lava_glass', 'obsidian', 'quartz', 'frost_brick', 'rune_stone', 'marble', 'mossy_stone', 'glass', 'stone'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const log = [];
for (const [when, hour] of [['day', 12], ['night', 23]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://localhost:${port}/three.html?e2e&hour=${hour}`);
  await wait(4000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
  }
  await wait(6000);
  for (let tries = 0; tries < 5; tries++) {
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
    await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
    await wait(5000);
    if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
  }
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await wait(1500);
  const before = await page.evaluate(() => { const s = window.__ph3d.realm.stats(); return { calls: s.calls, triangles: s.triangles }; });
  const placed = await page.evaluate(async (ids) => {
    const ph = window.__ph3d;
    const r = ph.realm.e2e;
    const f = r.feet;
    const mats = ph.api.state.player.materials;
    for (const id of ids) mats[id] = (mats[id] ?? 0) + 5;
    const out = [];
    let i = 0;
    for (const [dx, dz] of [[1, 3], [2, 0], [2, 1], [0, 3], [3, 0], [3, 1], [1, 2], [2, 2], [0, 2], [-1, 2]]) {
      const x = Math.floor(f.x) + dx;
      const z = Math.floor(f.z) + dz;
      let y = Math.floor(f.y) + 2;
      while (y > 0 && (r.kindAt(x, y, z) === 'air' || r.kindAt(x, y, z) === '')) y--;
      const res = await ph.api.realmPlace({ x, y, z, n: [0, 1, 0] }, ids[i]).catch((e) => ({ kind: 'err ' + e }));
      out.push(`${ids[i]}@${x},${y + 1},${z}:${res?.kind ?? res}`);
      i++;
    }
    await r.resync();
    return out;
  }, IDS);
  await page.evaluate((night) => {
    if (night) window.__ph3d.stage.setNight(true);
    window.__ph3d.realm.zoom(0.9);
  }, when === 'night');
  await wait(2500);
  const after = await page.evaluate(() => ({ rares: window.__ph3d.realm.e2e.rares?.() ?? null, ...window.__ph3d.realm.stats(), buildMs: 0, chunk: 0 }));
  console.log(when, JSON.stringify(placed), 'before', JSON.stringify(before), 'after', JSON.stringify(after));
  await page.screenshot({ path: `${OUT}/land-${tag}-${when}.png`, scale: 'css' });
  await ctx.close();
}
log.length && console.log(log.slice(0, 5));
await b.close();
