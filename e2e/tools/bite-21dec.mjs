// R21-FISH-2 READABLE BITE: one lake cast on a phone: shots of the wait, a nibble and the bite, and how much of the bite window is left
// at the first frame that shows the "!". Then a second cast with an early press on the nibble (the toast). One browser, closed at the end.
// node e2e/tools/bite-21dec.mjs <port> <outdir> [w] [h] [still]   (npx vite --port <port> in client/; 'still' = reduced motion)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '4741';
const out = process.argv[3] ?? 'tools/out/bite-21dec';
const W = Number(process.argv[4] ?? 360);
const H = Number(process.argv[5] ?? 780);
const still = process.argv[6] === 'still';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: still ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
  await page.waitForTimeout(6000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
  await page.waitForTimeout(4000);
  // Fishing needs the rod (the free basic one).
  await page.evaluate(() => {
    const a = window.__ph3d.api;
    if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
  });
  // Every frame that shows something new: the state and the ms left of the rule's bite window.
  await page.evaluate(() => {
    const log = (window.__bite = []);
    let last = '';
    const loop = () => {
      const d = window.__ph3d.lake.fishDebug();
      const k = d ? (d.phase === 'wait' && d.nibbleMs > 0 ? 'nibble' : d.phase) + (d.markOn ? '!' : '') : 'none';
      if (k !== last) log.push({ k, at: Math.round(performance.now()), biteMs: d?.biteMs, text: document.querySelector('.fish-text')?.textContent });
      last = k;
      requestAnimationFrame(loop);
    };
    loop();
  });
  const cast = () =>
    page.evaluate(async () => {
      const { lake, api } = window.__ph3d;
      const ray = { intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } };
      for (let y = 176; y < 384; y += 32)
        for (let x = 304; x < 576; x += 32)
          if (lake.waterAt({ x, y }) && (await api.castAt({ x, y }))) {
            lake.tap(ray, { x, y });
            return { x, y };
          }
      return null;
    });
  const until = (want) =>
    page.waitForFunction((w) => {
      const d = window.__ph3d.lake.fishDebug();
      return d && (w === 'nibble' ? d.phase === 'wait' && d.nibbleMs > 0 : d.phase === w);
    }, want, { timeout: 45000, polling: 'raf' });
  const S = (n) => page.screenshot({ path: `${out}/${W}${still ? '-still' : ''}-${n}.png` });
  const press = () => page.evaluate(() => window.__ph3d.lake.press(null, { intersectObjects: () => [] }, null));

  console.log('cast', JSON.stringify(await cast()));
  await until('wait');
  await page.waitForTimeout(900);
  await S('1-wait');
  await until('nibble');
  await S('2-nibble');
  await until('bite');
  await S('3-bite');
  await page.waitForTimeout(3000);
  console.log('cast 2', JSON.stringify(await cast()));
  await until('nibble');
  await press();
  await page.waitForTimeout(400);
  await S('4-early');
  console.log(JSON.stringify(await page.evaluate(() => window.__bite), null, 0));
  console.log('errors', errors.slice(0, 5));
} finally {
  await browser.close();
}
