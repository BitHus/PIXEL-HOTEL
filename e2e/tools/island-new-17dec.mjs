// Style check 17 Dec: the new island pieces (Dock planks, Pale gravel, Landing stairs, Limewash, Grape trellis, Terracotta edge, Shell tile,
// Rope post, Sea brick, Rose granite), a five-block lighthouse and a small tiled roof, next to old blocks, on the land, day and night, 412 x 915.
// node e2e/tools/island-new-17dec.mjs [port] [tag]  -> docs/art-sheets/beach-style-17dec/island-<tag>-<day|night>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const port = process.argv[2] || '5391';
const tag = process.argv[3] || 'now';
const OUT = 'docs/art-sheets/beach-style-17dec';
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const log = [];
for (const night of [false, true]) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 240000, waitUntil: 'domcontentloaded' });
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
    await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
    await wait(6000);
    if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
  }
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await wait(1500);
  const placed = await page.evaluate(async () => {
    const ph = window.__ph3d;
    const r = ph.realm.e2e;
    const f = r.feet;
    const mats = ph.api.state.player.materials;
    const out = [];
    const top = (x, z) => {
      let y = Math.floor(f.y) + 8;
      while (y > 0 && (r.kindAt(x, y, z) === 'air' || r.kindAt(x, y, z) === '')) y--;
      return y;
    };
    async function stack(dx, dz, ids) {
      const x = Math.floor(f.x) + dx;
      const z = Math.floor(f.z) + dz;
      for (const id of ids) {
        const m = ph.api.state.player.materials;
        m[id] = (m[id] ?? 0) + 3;
        const y = top(x, z);
        const res = await ph.api.realmPlace({ x, y, z, n: [0, 1, 0] }, id).catch((e) => ({ kind: 'err ' + e }));
        out.push(`${id}@${dx},${dz}:${res?.kind ?? res}:${res?.problem ?? ""}`);
        await r.resync();
        await new Promise((ok) => setTimeout(ok, 300));
      }
    }
    const row = ['dock_planks', 'pale_gravel', 'landing_stairs', 'limewash', 'grape_trellis', 'terracotta_edge', 'shell_tile'];
    for (let i = 0; i < row.length; i++) await stack(i - 3, 2, [row[i]]);
    await stack(-3, 0, ['rope_post']);
    await stack(2, 0, ['sea_brick']);
    await stack(3, 0, ['granite']);
    // Lighthouse: sea brick column, lantern, copper cap; a glass lens beside the lantern on shell tiles.
    await stack(-3, 3, ['sea_brick', 'sea_brick', 'lantern_block', 'copper_plate']);
    await stack(-2, 3, ['shell_tile', 'shell_tile', 'glass']);
    // A small cottage corner: limewash and half-timber walls under a tiled roof.
    await stack(1, 3, ['half_timber', 'half_timber', 'roof_tiles']);
    await stack(2, 3, ['limewash', 'limewash', 'roof_tiles']);
    await stack(3, 3, ['half_timber', 'half_timber', 'roof_tiles']);
    await r.resync();
    return out;
  });
  await page.evaluate((n) => {
    window.__ph3d.stage.setNight(n);
    window.__ph3d.realm.zoom(0.9);
  }, night);
  await wait(3000);
  console.log(night ? 'night' : 'day', placed.join(' '));
  await page.screenshot({ path: `${OUT}/island-${tag}-${night ? 'night' : 'day'}.png` });
  await ctx.close();
}
log.length && console.log(log.slice(0, 5));
await b.close();
