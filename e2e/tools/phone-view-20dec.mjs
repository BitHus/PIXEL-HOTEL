// PHONE VIEW 20 DEC (owner "the phone screen is unclear", tester TESTER-20DEC-CLARITY #8 + #9): the tavern's first view on a new game,
// then the play framing with the avatar at the back (the brewhouse) and in the kitchen by the land door, at three phone sizes.
// node e2e/tools/phone-view-20dec.mjs <port> <outdir> <tag>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5493', out = 'docs/art-sheets/phone-view-20dec', tag = 'after', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const sizes = [[412, 915], [360, 780], [412, 720]].filter(([w, h]) => !only || only === `${w}x${h}`);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const report = {};
for (const [w, h] of sizes) {
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${out}/${tag}-first-${w}x${h}.png` });
  // The room's screen box against the band between the top HUD and the hotbar.
  const box = () =>
    page.evaluate(() => {
      const { rig, view } = window.__ph3d;
      const U = 32;
      const pts = [];
      for (const [x, z] of [[0, 0], [view.room.w / U, 0], [view.room.w / U, view.room.h / U], [0, view.room.h / U]]) for (const y of [0, 2.6]) pts.push(rig.toScreen({ x, y, z, isVector3: true, clone() { return this; } }));
      return { zoom: +rig.camera.zoom.toFixed(3), y0: Math.round(Math.min(...pts.map((p) => p.y))), y1: Math.round(Math.max(...pts.map((p) => p.y))), x0: Math.round(Math.min(...pts.map((p) => p.x))), x1: Math.round(Math.max(...pts.map((p) => p.x))) };
    }).catch((e) => String(e));
  const first = await box();
  // Play: walk to the brewing barrel (the back of the room), then to the stove (the kitchen, beside the land door).
  const walkTo = async (type, name) => {
    await page.evaluate((t) => {
      const { me, view, api } = window.__ph3d;
      const it = api.state.items.find((i) => i.roomId === view.room.id && i.typeId === t);
      if (!it) return;
      me.follow([{ x: me.pos.x, y: me.pos.y }, { x: it.x, y: it.y + 40 }]);
    }, type);
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${out}/${tag}-${name}-${w}x${h}.png` });
    return box();
  };
  const barrel = await walkTo('brewing_barrel', 'barrel');
  const stove = await walkTo('stove', 'kitchen');
  // The land door (the garden arch in the kitchen's back wall): stand by the sink, then a close look (zoom 1.4) at the arch.
  const sink = await walkTo('sink', 'landdoor');
  await page.evaluate(() => {
    const { rig, view } = window.__ph3d;
    rig.zoomBy(1.4 / rig.camera.zoom);
    // The arch's middle (innDoors.json shopApart: col 15, w 2, back wall), 1.2 up the view.
    rig.jumpTo({ x: (view.room.w / 32) * (16 / 18), z: 0.2 });
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${tag}-landdoor-close-${w}x${h}.png` });
  report[`${w}x${h}`] = { first, barrel, stove, sink, errors: errors.slice(0, 5) };
  await ctx.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
