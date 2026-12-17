// FISHING FEEL 17 DEC: shots of one lake cast on a phone: the line waiting, the bite, three reel moments (held, so the fish fights),
// and the catch (or the escape). One browser, closed at the end.
// node e2e/tools/fishing-feel-17dec.mjs <port> <outdir> <w> <h> <prefix>   (production build: npx vite preview --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '4731';
const out = process.argv[3] ?? 'docs/art-sheets/fishing-17dec';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const pre = process.argv[6] ?? 'after';
// Optional (shots only): the catch to show, 'id:rank:cm' (written onto the running session while it waits, so a fight is on camera).
const force = process.argv[7] ?? '';
const tag = `${pre}-${W}`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/index.html?notitle&e2e&square=0&stage=0`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const S = async (n) => {
    await page.screenshot({ path: `${out}/${tag}-${n}.png` });
    console.log('shot', n);
  };
  const dbg = () => page.evaluate(() => window.__ph3d.lake.fishDebug());
  await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
  await page.waitForTimeout(4000);
  // A stub ray (no tree, no bench) and a water point the API can cast at.
  const cast = () =>
    page.evaluate(async () => {
      const { lake, api } = window.__ph3d;
      const ray = { intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } };
      // The lake room is 18 x 12 cells of 32 px; cast from the middle of the pond outwards.
      for (let y = 176; y < 384; y += 32)
        for (let x = 304; x < 576; x += 32)
          if (lake.waterAt({ x, y }) && (await api.castAt({ x, y }))) {
            lake.tap(ray, { x, y });
            return { x, y };
          }
      return null;
    });
  console.log('cast', JSON.stringify(await cast()));
  // Wait for the session, then shoot the waiting line.
  for (let i = 0; i < 60 && !(await dbg()); i++) await page.waitForTimeout(250);
  if (force) {
    const [id, rank, cm] = force.split(':');
    await page.evaluate(({ id, rank, cm }) => Object.assign(window.__ph3d.api.fish, { catchId: id, rank, cm: Number(cm), fishPower: 1.3 }), { id, rank, cm });
  }
  await page.waitForTimeout(900);
  await S('1-wait');
  // The bite: poll until the phase is 'bite', shoot, then press and hold (the strike).
  let d = await dbg();
  for (let i = 0; i < 200 && d && d.phase === 'wait'; i++) {
    await page.waitForTimeout(40);
    d = await dbg();
  }
  console.log('phase', d?.phase, d?.catchId);
  await page.waitForTimeout(120);
  await S('2-bite');
  const press = () => page.evaluate(() => window.__ph3d.lake.press(null, { intersectObjects: () => [] }, null));
  const release = () => page.evaluate(() => window.__ph3d.lake.release());
  await press();
  await page.waitForTimeout(160);
  await S('3-strike');
  // The reel: a simple player that holds while the box is left of the fish, so the fish fights and the line strains.
  let shot = 0;
  const marks = [700, 1400, 2100, 2800, 3500, 4200];
  const t0 = Date.now();
  let held = true;
  let caughtShot = false;
  while (Date.now() - t0 < 25000) {
    d = await dbg();
    if (!d) {
      if (!caughtShot) {
        await page.waitForTimeout(250);
        await S('5-end');
        caughtShot = true;
      }
      break;
    }
    const r = await page.evaluate(() => window.__ph3d.api.fish ?? null);
    if (r && r.phase === 'reel') {
      // Let go while the line is red (the fight style's tension), like a player who reads it.
      const want = r.boxPos < r.fishPos && (r.tension ?? 0) < 0.45;
      if (want && !held) await press();
      if (!want && held) await release();
      held = want;
    }
    if (shot < marks.length && Date.now() - t0 > marks[shot]) {
      await S(`4-reel-${shot + 1}`);
      console.log('reel', shot + 1, JSON.stringify({ mood: d.mood, tension: d.tension, fight: d.fight }));
      shot++;
    }
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(700);
  await S('6-card');
  console.log('errors', errors.slice(0, 5));
} finally {
  await browser.close();
}
