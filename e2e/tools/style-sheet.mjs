// EVERY FLOOR AND WALL A PLAYER CAN PICK, seen in the running game (29 Dec): the tavern (or --room=hotel) wears each pair in turn on a phone.
// Usage: node e2e/tools/style-sheet.mjs <port> <outdir> [--room=shop|hotel|cellar] [--only=brick,plaster] [--turns=1|4] [--hour=20] [--at=x,z,span]
// Writes <outdir>/<room>-<floor>+<wall>-<turn>.png and prints draw calls and triangles. Nothing is saved: only the drawn copy of the room changes.
import { chromium } from 'playwright';
import fs from 'node:fs';
const [port, out, ...rest] = process.argv.slice(2);
const opt = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const kind = opt('room', 'shop');
const PAIRS = [['bare', 'bare'], ['wood_planks', 'plaster'], ['stone_tiles', 'brick'], ['red_carpet', 'wood_panels'], ['basket_oak', 'plank_batten'], ['checker_tiles', 'fieldstone'], ['rush_matting', 'green_wainscot'],
  ['lake_pebbles', 'reed_wall'], ['slate_flags', 'copper_panels'], ['garden_pavers', 'ivy_brick'], ['crypt_flagstones', 'bone_wall'], ['blue_glaze_tiles', 'night_sky_plaster'], ['kitchen_tiles', 'bakery_check']];
const only = opt('only', '').split(',').filter(Boolean);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: Number(opt('dpr', '2')), serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) errors.push(m.text().slice(0, 600)); });
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&notitle&stage=0&hour=${opt('hour', '20')}`, { timeout: 120000 });
const name = page.getByLabel('Display name');
await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await name.count()) { await name.fill('Robin'); for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await page.waitForTimeout(900); } }
await page.waitForFunction(() => window.__ph3d?.view, null, { timeout: 90000 });
await page.waitForTimeout(6000);
if (kind !== 'shop') { await page.evaluate((k) => window.__ph3d.places.openKind(k), kind); await page.waitForTimeout(3500); }
await page.addStyleTag({ content: '#ui,.hud,#labels{visibility:hidden!important}#ui *{visibility:hidden!important}' });
console.log('room', await page.evaluate(() => { const r = window.__ph3d.view.room; return [r.shape, r.w / 32, r.h / 32, window.__ph3d.rig.camera.zoom].join(' '); }));
for (const [floor, wall] of PAIRS) {
  if (only.length && !only.includes(floor) && !only.includes(wall)) continue;
  await page.evaluate(([f, w]) => {
    const v = window.__ph3d.view;
    window.__items ??= v.items.map((i) => ({ ...i }));
    const { floorCells, ...room } = v.room;
    v.setRoom({ ...room, floorStyle: f, wallStyle: w }, window.__items);
  }, [floor, wall]);
  const turns = Number(opt('turns', '1'));
  for (let t = 0; t < turns; t++) {
    if (t) { await page.evaluate(() => { const r = window.__ph3d.rig; r.rotate(Math.PI / 2); r.rotateEnd(); }); await page.waitForTimeout(1600); }
    // --at=x,z,span: the middle of the view on the floor and how many units it shows (default: as the game stands).
    if (opt('at', '')) await page.evaluate(([x, z, s]) => {
      const r = window.__ph3d.rig; const V = r.camera.position.constructor;
      r.frame([new V(x - s, 0, z - s), new V(x + s, 0, z + s), new V(x - s, 0, z + s), new V(x + s, 0, z - s)], { x: 0, y: 0, w: innerWidth, h: innerHeight }, 3);
    }, opt('at', '').split(',').map(Number));
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}/${kind}-${floor}+${wall}-${t}.png` });
  }
  if (turns > 1) await page.evaluate(() => { const r = window.__ph3d.rig; r.rotate(Math.PI / 2); r.rotateEnd(); });
  const i = await page.evaluate(() => { const r = window.__ph3d.stage.renderer.info.render; return [r.calls, r.triangles]; });
  console.log(floor, wall, 'calls', i[0], 'triangles', i[1]);
}
console.log('errors', errors);
await b.close();
