// WG3 SEAMLESS DOOR (coder 2 Dec): ?world=one, the tavern's land door 5 round trips. Every drawn frame is sampled (9 pixels, core/doorPush3d.ts
// probe) and a frame counts as BLACK when the scene drawn is black where no non-black copy covers it. Also: the black .room-fade never shows,
// the land is prepared near the door (DOOR_PRELOAD_CELLS), arrival on the doorstep, a reduced-motion trip, 0 console errors.
// Usage: node e2e/tools/doorpush.mjs <port> [outdir]   (dev server: npx vite --port <port> in client/; PW_CHROME optional)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5287';
const out = process.argv[3] ?? '';
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};

async function session(reduce) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3000);
  await click('button:has-text("Thanks")');
  // The black room fade must never switch on (a MutationObserver counts it).
  await page.evaluate(() => {
    window.__fadeOn = 0;
    const f = document.querySelector('.room-fade');
    if (f) new MutationObserver(() => f.classList.contains('on') && window.__fadeOn++).observe(f, { attributes: true });
  });
  return { ctx, page, errors };
}

const waitFor = async (page, fn, ms = 8000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await page.evaluate(fn)) return Date.now() - t0;
    await page.waitForTimeout(25);
  }
  return -1;
};

// ---------- 1. Normal motion: preload + 5 round trips ----------
{
  const { ctx, page, errors } = await session(false);
  const tag = (n) => (out ? page.screenshot({ path: `${out}/doorpush-${n}.png` }) : null);
  check('tavern: 0 errors so far', errors.length === 0, errors.join(' | ').slice(0, 300));
  const before = await page.evaluate(() => window.__ph3d.realm.prepared);
  // Walk-up: put the avatar 3 cells in front of the land door; the frame tick prepares the land.
  const spot = await page.evaluate(() => window.__ph3d.places.realmDoorSpot());
  check('land door spot known', spot !== null, JSON.stringify(spot));
  await page.evaluate((s) => {
    window.__ph3d.me.c.pos = { x: s.x, y: s.y + 96 };
  }, spot);
  const prepMs = await waitFor(page, () => window.__ph3d.realm.prepared);
  check('land prepared near the door', before === false && prepMs >= 0, `before ${before}, ready after ${prepMs} ms`);
  await tag('0-tavern');
  await page.evaluate(() => window.__ph3d.doorPush.probe.on());
  const trips = [];
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
    const inMs = await waitFor(page, () => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy);
    if (i === 0) await tag('1-land');
    const doorstep = await page.evaluate(() => {
      const e = window.__ph3d.realm.e2e;
      const p = e.portal;
      const f = e.feet;
      return p && f ? Math.hypot(f.x - (p.x + 0.5), f.z - (p.z + 0.5)) : -1;
    });
    await page.waitForTimeout(300);
    const t1 = Date.now();
    await page.evaluate(() => void window.__ph3d.places.backToTavern());
    const backMs = await waitFor(page, () => !window.__ph3d.realm.active && !window.__ph3d.doorPush.busy && window.__ph3d.view.room.kind === 'shop');
    if (i === 0) await tag('2-back');
    await page.waitForTimeout(300);
    trips.push({ inMs, backMs, doorstep: +doorstep.toFixed(2), total: Date.now() - t0, back: Date.now() - t1 });
  }
  const frames = await page.evaluate(() => window.__ph3d.doorPush.probe.off());
  const pushes = await page.evaluate(() => window.__ph3d.doorPush.probe.pushes);
  const black = frames.filter((f) => f.sceneBlack && (f.overlay < 0.02 || f.copyBlack));
  const sceneBlack = frames.filter((f) => f.sceneBlack).length;
  const covered = frames.filter((f) => f.overlay > 0).length;
  let gap = 0;
  for (let i = 1; i < frames.length; i++) gap = Math.max(gap, frames[i].t - frames[i - 1].t);
  console.log(`trips ${JSON.stringify(trips)}`);
  console.log(`frames sampled ${frames.length}, under the copy ${covered}, scene black ${sceneBlack}, visible black ${black.length}, longest frame gap ${gap.toFixed(0)} ms, pushes ${pushes}`);
  check('5 round trips through the door', trips.every((t) => t.inMs >= 0 && t.backMs >= 0), JSON.stringify(trips.map((t) => [t.inMs, t.backMs])));
  check('10 pushes ran', pushes === 10, `${pushes}`);
  check('no fully black frame', black.length === 0 && frames.length > 50, `${black.length} of ${frames.length}`);
  check('the black room fade never showed', (await page.evaluate(() => window.__fadeOn)) === 0);
  check('arrival next to the tavern door (doorstep)', trips.every((t) => t.doorstep >= 0 && t.doorstep < 2.5), trips.map((t) => t.doorstep).join(','));
  check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 400));
  await ctx.close();
}

// ---------- 2. Reduced motion: an instant cut, still never black ----------
{
  const { ctx, page, errors } = await session(true);
  await page.evaluate(() => window.__ph3d.doorPush.probe.on());
  const t0 = Date.now();
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  const inMs = await waitFor(page, () => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy);
  await page.evaluate(() => void window.__ph3d.places.backToTavern());
  const backMs = await waitFor(page, () => !window.__ph3d.realm.active && !window.__ph3d.doorPush.busy);
  const frames = await page.evaluate(() => window.__ph3d.doorPush.probe.off());
  const black = frames.filter((f) => f.sceneBlack && (f.overlay < 0.02 || f.copyBlack));
  const partial = frames.filter((f) => f.overlay > 0 && f.overlay < 1).length;
  console.log(`reduced motion: in ${inMs} ms, back ${backMs} ms, frames ${frames.length}, partial-opacity frames ${partial}, total ${Date.now() - t0} ms`);
  check('reduced motion: no dissolve frames (instant cut)', partial === 0, `${partial}`);
  check('reduced motion: no black frame', black.length === 0, `${black.length}`);
  check('reduced motion: 0 console errors', errors.length === 0, errors.join(' | ').slice(0, 300));
  await ctx.close();
}

await browser.close();
console.log(failed ? `FAILS ${failed}` : 'FAILS 0');
process.exit(failed ? 1 : 0);
