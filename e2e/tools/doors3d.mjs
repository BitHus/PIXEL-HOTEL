// TEMP coder DOOR GLITCH harness (2 Dec): door shots in every place while the camera turns and zooms; two frames per view to catch shimmer.
// node e2e/tools/doors3d.mjs <port> <tag>   -> r3d9-shots/doors-<tag>-<vp>-<place>-<yaw>.png (+ a pixel-diff count between the two frames)
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
const port = process.argv[2] ?? '5333';
const tag = process.argv[3] ?? 'before';
const only = process.argv[4] ?? '';
mkdirSync('r3d9-shots', { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const report = [];
for (const [w, h, vp] of [[1280, 800, 'pc'], [360, 780, 'phone']]) {
  if (only && only !== vp) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one`);
  await page.waitForTimeout(3500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(4000);
  // Go to a door: put the avatar right in front of it so the locked camera frames it.
  const shoot = async (place, yaws = [0, 0.8, 1.6, 2.6, 3.4, 4.4, 5.4], zooms = [1]) => {
    for (const z of zooms) {
      for (const y of yaws) {
        await page.evaluate(([y, z]) => {
          const g = window.__ph3d;
          const r = g.realm.active ? null : g.rig;
          const rig = r ?? g.rig;
          rig.resetYaw();
          rig.rotate(y);
          rig.rotateEnd?.();
          if (z !== 1) rig.zoomBy(z);
        }, [y, z]);
        await page.waitForTimeout(900);
        const name = `r3d9-shots/doors-${tag}-${vp}-${place}-y${y}-z${z}`;
        const a = await page.screenshot({ path: `${name}.png` });
        await page.waitForTimeout(90);
        const b = await page.screenshot();
        const pa = PNG.sync.read(a);
        const pb = PNG.sync.read(b);
        const diff = new PNG({ width: pa.width, height: pa.height });
        const n = pixelmatch(pa.data, pb.data, diff.data, pa.width, pa.height, { threshold: 0.15 });
        if (n > 0) writeFileSync(`${name}-diff.png`, PNG.sync.write(diff));
        report.push(`${vp} ${place} yaw ${y} zoom ${z}: ${n} px changed between two frames`);
        if (z !== 1) await page.evaluate((z) => window.__ph3d.rig.zoomBy(1 / z), z);
      }
    }
  };
  const walkTo = (x, y) => page.evaluate(([x, y]) => window.__ph3d.me.c.pos && Object.assign(window.__ph3d.me.c.pos, { x, y }), [x, y]);
  const doorFront = (id) => page.evaluate((id) => {
    const g = window.__ph3d;
    const ds = g.view.room;
    return ds;
  }, id);
  void doorFront;
  // Tavern (back wall cellar door, side doors).
  await shoot('tavern', [0, 1.6, 3.2, 4.7]);
  for (const kind of ['hotel', 'farm', 'lakeside']) {
    await page.evaluate((k) => window.__ph3d.places.openKind(k), kind);
    await page.waitForTimeout(2500);
    await shoot(kind, [0, 1.6, 3.2, 4.7]);
  }
  // Grand hotel landing: through the suite door.
  await page.evaluate(() => window.__ph3d.places.openKind('hotel'));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__ph3d.places.useDoor('suite_to_tavern'));
  await page.waitForTimeout(3000);
  await shoot('landing', [0, 1.6, 3.2, 4.7]);
  // Realm: the tavern front, the portal door, the shaft house.
  await page.evaluate(() => window.__ph3d.places.openKind('shop', true));
  await page.waitForTimeout(2000);
  const inRealm = await page.evaluate(async () => (await window.__ph3d.realm.enter()) === true);
  await page.waitForTimeout(3500);
  if (inRealm) await shoot('realm', [0, 1.6, 3.2, 4.7], [1, 0.6]);
  writeFileSync(`r3d9-shots/doors-${tag}-${vp}-errors.txt`, errs.join('\n'));
  report.push(`${vp} errors: ${errs.length} ${errs[0] ?? ''}`);
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
