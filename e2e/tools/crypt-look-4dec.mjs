// FIXLIST S-2 / S-4 / S-11 (4 Dec eve): crypt look shots (low wall caps, the held sword, banners and wall torches by a cut wall).
// node e2e/tools/crypt-look-4dec.mjs <port> <outdir> [tag]   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5847';
const out = process.argv[3] ?? 'test-results/crypt-look';
const tag = process.argv[4] ?? 'shot';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
// A seeded Math.random (SEED env), so before and after shots show the same crypt floor.
await page.addInitScript((seed) => {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}, Number(process.env.SEED ?? 7));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/${tag}-00-boot.png` });
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
await page.waitForTimeout(900);
const yes = page.locator('.confirm-yes').first();
if (await yes.count()) await yes.dispatchEvent('click');
await page.waitForTimeout(3000);
const S = async (n, wait = 700) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${tag}-${n}.png` });
  console.log('shot', n);
};
// Freeze the enemies (no fights in the shots) and keep the player alive.
await page.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  run.enemies.length = 0;
  run.player.hp = run.player.maxHp = 999;
});
await S('01-start', 1200);
// A banner in the middle of a room floor (a 'banner' decor with floor to the north) and one by a north wall; a wall torch.
const info = await page.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  const m = run.map;
  const fl = (c, r) => c >= 0 && r >= 0 && c < m.cols && r < m.rows && m.blocks[r * m.cols + c] === 'floor';
  const pc = Math.floor(run.player.x / 32), pr = Math.floor(run.player.y / 32);
  // open spot near the player: floor all around
  let open = null, wallSpot = null;
  for (let d = 0; d < 12 && (!open || !wallSpot); d++) {
    for (let r = pr - d; r <= pr + d; r++) for (let c = pc - d; c <= pc + d; c++) {
      let all = true;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (!fl(c + dc, r + dr)) all = false;
      if (all && !open) open = { c, r };
      if (!wallSpot && fl(c, r) && !fl(c, r - 1) && fl(c, r + 1) && fl(c, r + 2) && fl(c - 1, r) && fl(c + 1, r)) wallSpot = { c, r };
    }
  }
  m.decor = m.decor ?? [];
  if (open) m.decor.push({ kind: 'banner', c: open.c, r: open.r, solid: false });
  if (wallSpot && !(open && wallSpot.c === open.c && wallSpot.r === open.r)) m.decor.push({ kind: 'banner', c: wallSpot.c, r: wallSpot.r, solid: false });
  return { open, wallSpot, player: { c: pc, r: pr } };
});
console.log(JSON.stringify(info));
await page.evaluate(() => window.__ph3d.crypt.enter(window.__ph3d.api.state.run, false));
await page.waitForTimeout(800);
const put = (c, r) => page.evaluate(([c, r]) => {
  const p = window.__ph3d.api.state.run.player;
  p.x = c * 32 + 16;
  p.y = r * 32 + 16;
}, [c, r]);
if (info.open) {
  await put(info.open.c, info.open.r + 1);
  await S('02-banner-open-a', 1500);
  await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
  await S('03-banner-open-b', 1500);
  await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
}
if (info.wallSpot) {
  await put(info.wallSpot.c, info.wallSpot.r + 1);
  await S('04-banner-wall-a', 1500);
  await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
  await S('05-banner-wall-b', 1500);
  await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
}
// Zoom in on the avatar: the sword at rest and walking.
await page.evaluate((z) => window.__ph3d.rig.zoomBy?.(z), Number(process.env.ZOOM ?? 1.8));
await S('06-sword-idle', 1200);
for (let i = 0; i < 4; i++) {
  await page.evaluate(() => window.__ph3d.rig.turn(1));
  await S(`07-turn-${i}`, 900);
}
console.log('errors', errors.slice(0, 4).join(' | ').slice(0, 400));
await browser.close();
