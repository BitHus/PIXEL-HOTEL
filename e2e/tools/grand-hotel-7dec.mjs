// GRAND HOTEL 7 DEC (owner: "a random flying pole, and the Grand Hotel is boring"): the lobby and both landings at 412x915 from several
// camera turns, plus draw calls / triangles per view.
// node e2e/tools/grand-hotel-7dec.mjs <port> <tag> [lobby|landing|all] [zoom]  -> docs/art-sheets/grand-hotel-7dec/<tag>-<place>-y<yaw>.png
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const port = process.argv[2] ?? '5319';
const tag = process.argv[3] ?? 'before';
const only = process.argv[4] ?? 'all';
const zoom = Number(process.argv[5] ?? '0.6');
const out = 'docs/art-sheets/grand-hotel-7dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const ctx = await browser.newContext({ viewport: process.env.PC ? { width: 1280, height: 800 } : { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: !process.env.PC });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one${only === "square" ? "" : "&square=0"}`);
await page.waitForTimeout(3500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(3500);
// Hide the guide card and toasts so the room reads.
await page.addStyleTag({ content: '.guide-card,.guide3d,.toast,.place-ribbon{display:none!important}' });
const report = [];
const stats = () => page.evaluate(() => {
  const i = window.__ph3d.stage.renderer.info.render;
  return { calls: i.calls, tris: i.triangles };
});
const shoot = async (place, yaws) => {
  for (const y of yaws) {
    await page.evaluate(([y, z]) => {
      const rig = window.__ph3d.rig;
      rig.resetYaw();
      rig.rotate(y);
      rig.rotateEnd?.();
      rig.zoomBy?.(z);
    }, [y, zoom]);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${tag}-${place}-y${y}.png` });
    const s = await stats();
    report.push(`${place} yaw ${y}: calls ${s.calls} tris ${s.tris}`);
    await page.evaluate((z) => window.__ph3d.rig.zoomBy?.(1 / z), zoom);
  }
};
const yaws = [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6];
if (only === 'all' || only === 'lobby' || only === 'landing') {
  await page.evaluate(() => window.__ph3d.places.openKind('hotel'));
  await page.waitForTimeout(1500);
  // Into the lobby through the Travel map's Grand Hotel row (the Worlds button opens the map).
  const worlds = page.locator('button:has-text("Worlds"), [aria-label*="Worlds"]').first();
  if (await worlds.count()) await worlds.dispatchEvent('click');
  await page.waitForTimeout(800);
  const row = page.locator('.tm-row:has-text("Grand Hotel")').first();
  if (await row.count()) await row.dispatchEvent('click');
  await page.waitForTimeout(3500);
  const inLobby = await page.evaluate(() => window.__ph3d.view.room.id);
  report.push(`room id after goGrand: ${inLobby}`);
  if (process.env.STAND) {
    const [sx, sy] = process.env.STAND.split(',').map(Number);
    await page.evaluate(async ([x, y]) => { const g = window.__ph3d; const path = await g.api.walk({ x, y }); if (path) g.me.follow(path, null, true); }, [sx, sy]);
    await page.waitForTimeout(6000);
  }
  if (only !== 'landing') await shoot('lobby', yaws);
}
if (only === 'square') {
  // As the owner arrives: the castle square first, then through the Grand Hotel door (stalls.json hotelDoor col 18, w 2).
  const ok = await page.evaluate(async () => {
    const sq = window.__ph3d.places.square();
    if (!sq) return 'no square';
    await sq.enter();
    return 'ok';
  });
  report.push(`square: ${ok}`);
  await page.waitForTimeout(3500);
  await page.evaluate(() => {
    const me = window.__ph3d.me;
    me.c.walk([{ x: 608, y: 16 }]);
    me.c.pos = { x: 608, y: 16 };
  });
  await page.waitForTimeout(4000);
  report.push(`room id after the square door: ${await page.evaluate(() => window.__ph3d.view.room.id)}`);
  await shoot('fromsquare', yaws);
}
if (only === 'all' || only === 'landing') {
  // From the lobby: stand on the lift spot (cols 2-3, row 0), the lift plate opens, press Lantern Landing.
  await page.evaluate(() => {
    const me = window.__ph3d.me;
    me.c.walk([{ x: 96, y: 16 }]);
    me.c.pos = { x: 96, y: 16 };
  });
  await page.waitForTimeout(1500);
  const btn = page.locator('.hotel-lift button:has-text("Lantern")').first();
  if (await btn.count()) await btn.dispatchEvent('click');
  await page.waitForTimeout(3500);
  report.push('room id after the lift: ' + (await page.evaluate(() => window.__ph3d.view.room.id)));
  await shoot('landing', [0, 1.6, 3.2, 4.8]);
}
writeFileSync(`${out}/${tag}-report.txt`, [...report, `errors: ${errs.length} ${errs[0] ?? ''}`].join('\n'));
console.log(report.join('\n'), '\nerrors', errs.length, errs[0] ?? '');
await browser.close();
