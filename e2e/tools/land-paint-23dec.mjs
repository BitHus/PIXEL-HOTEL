// PAINTED LAND 23 DEC: the older blocks (brick, planks, stone ...) on the land from four camera angles, 360 x 780.
// node e2e/tools/land-paint-23dec.mjs <port> <outDir> [hour] [build | sampler | sampler2]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5433', out = 'out', hour = '11', scene = 'build'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=${hour}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
const open = page.locator('button:has-text("Open my tavern")').first();
await open.waitFor({ timeout: 120000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await open.dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(4000);
await page.evaluate(() => { window.__ph3d.api.getSeason = async () => null; });
for (let i = 0; i < 4 && !(await page.evaluate(() => !!window.__ph3d.realm.active)); i++) { await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {}); await wait(6000); }
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
const spot = await page.evaluate(async ({ scene, page0 }) => {
  const S = await import('/@fs/C:/Users/ajren/pb-agent-paint1/shared/src/index.ts');
  const ph = window.__ph3d, e = ph.realm.e2e, a = ph.api, c = e.cell;
  const r = structuredClone(a.state.realm), g = S.decodeRealm(r);
  const gy = c.y - 1, X = c.x - 4, Z = c.z - 9; // floor level and the north-west corner of the site
  const put = (x, y, z, k) => S.setCell(g, X + x, gy + y, Z + z, S.kindIndex(g, k));
  for (let x = -3; x < 13; x++) for (let z = -2; z < 14; z++) for (let y = 0; y < 8; y++) { S.setCell(g, X + x, gy + y, Z + z, y ? 0 : 4); }
  const box = (x0, x1, z0, z1, y0, y1, k) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) put(x, y, z, k); };
  if (scene === 'build') {
    // a brick house on a castle stone foot, a plank upper wall under a gable roof, a plank terrace with stairs
    for (let x = 0; x < 6; x++) for (let z = 0; z < 4; z++) if (x === 0 || x === 5 || z === 0 || z === 3) { put(x, 1, z, 'castle_stone'); put(x, 2, z, 'brick'); put(x, 3, z, 'brick'); }
    for (const x of [1, 2]) put(x, 2, 3, 'glass');
    for (const x of [0, 5]) for (const z of [1, 2]) put(x, 4, z, 'planks');
    for (let x = 0; x < 6; x++) { put(x, 4, 0, 'roof_tiles@2'); put(x, 5, 1, 'roof_tiles@2'); put(x, 5, 2, 'roof_tiles@0'); put(x, 4, 3, 'roof_tiles@0'); }
    box(0, 5, 4, 5, 1, 1, 'planks'); put(3, 1, 6, 'plank_stairs@0'); put(4, 1, 6, 'plank_stairs@0');
    // garden walls: stone with moss, sandstone, a thatch shed corner, birch, a marble pair
    box(0, 4, 9, 9, 1, 2, 'stone'); put(1, 2, 9, 'mossy_stone'); put(2, 2, 9, 'mossy_stone'); put(0, 1, 10, 'stone'); put(0, 1, 11, 'stone');
    box(8, 11, 0, 0, 1, 3, 'sandstone'); box(11, 11, 1, 3, 1, 3, 'birch_planks'); box(8, 10, 1, 3, 0, 0, 'herringbone');
    box(8, 9, 6, 7, 1, 2, 'thatch'); box(10, 11, 6, 7, 1, 1, 'hay_bale'); box(8, 11, 10, 10, 1, 1, 'marble'); put(11, 2, 10, 'lantern_block');
  } else {
    // the sampler: every block that was one flat colour, two wide and two high, in rows
    const ids = ['brick', 'planks', 'birch_planks', 'stone', 'castle_stone', 'sandstone', 'marble', 'mossy_stone', 'thatch', 'hay_bale', 'wicker', 'clay', 'dirt', 'rich_soil', 'herringbone', 'lattice', 'snow_block', 'frost_brick', 'moss_block', 'gingerbread', 'woven_rug', 'copper_plate', 'rune_stone', 'lantern_block', 'star_lantern', 'flower_bed', 'toadstool', 'gift_box', 'banner_block', 'song_block', 'spring_cushion', 'amber_block', 'cinder_block', 'obsidian', 'sunstone', 'hearthstar', 'moonwell', 'quartz', 'stone_slab', 'plank_fence'];
    ids.forEach((id, i) => { const c = i % 5, r = Math.floor(i / 5) - 4 * page0, x = -2 + c * 3, z = 1 + r * 3; if (r < 0 || r > 3) return; put(x, 1, z, id); put(x + 1, 1, z, id); put(x, 2, z, id); });
  }
  const all = [];
  r.plants = {}; r.palette = [...g.palette];
  for (let cz = 0; cz * 16 < g.d; cz++) for (let cx = 0; cx * 16 < g.w; cx++) { S.storeChunk(r, g, cx, cz); all.push(1); }
  a.commit({ ...a.state, realm: r });
  a.realmGrid = null;
  await e.resync();
  return { x: X, y: gy, z: Z };
}, { scene, page0: scene === 'sampler2' ? 1 : 0 });
await wait(2500);
console.log('site', JSON.stringify(spot));
await page.evaluate((s) => Promise.race([window.__ph3d.realm.e2e.walkNear(s.x + 5, s.y + 1, s.z + 7), new Promise((ok) => setTimeout(ok, 8000))]), spot);
await page.evaluate(() => window.__ph3d.realm.zoom?.(0.9));
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden!important}' });
await wait(1500);
for (const yaw of [0, 90, 180, 270]) {
  if (yaw) { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); }
  await page.screenshot({ path: `${out}/${scene}-${yaw}.png` });
}
console.log('stats', JSON.stringify(await page.evaluate(() => { const s = window.__ph3d.realm.stats(); return { calls: s.calls, triangles: s.triangles }; })), 'errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
