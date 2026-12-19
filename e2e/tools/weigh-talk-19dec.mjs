// F-C WEIGH-IN TALK look check (coder 19 Dec, from park-talk-19dec.mjs): enter the town park at 412x915 and 360x780, tap a strolling
// townsperson three times (the 3rd tap = the weigh-in line), screenshot the bubble.
// node e2e/tools/weigh-talk-19dec.mjs <port> <outdir>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'weigh-talk-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

async function run(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess').catch(() => {});
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  const findFolk = async () => {
    // The strollers on screen: the Character roots in the park-life group, projected to CSS px (body middle).
    return await page.evaluate(() => {
      const ph = window.__ph3d;
      let g = null;
      ph.stage.scene.traverse((o) => { if (o.name === 'park-life') g = o; });
      if (!g) return [];
      const cam = ph.rig.camera;
      const el = ph.stage.renderer.domElement;
      const res = [];
      for (const c of g.children) {
        if (c.type !== 'Group' || !c.visible || c.children.some((m) => m.userData.bench !== undefined)) continue;
        const v = c.getWorldPosition(c.position.clone());
        v.y += 0.85;
        v.project(cam);
        const x = ((v.x + 1) / 2) * el.clientWidth;
        const y = ((1 - v.y) / 2) * el.clientHeight;
        if (x > 20 && x < el.clientWidth - 20 && y > 120 && y < el.clientHeight - 160) res.push({ x: Math.round(x), y: Math.round(y) });
      }
      return res;
    });
  };
  let folk = await findFolk();
  console.log(w, 'folk on screen', JSON.stringify(folk));
  const before = await page.evaluate(() => ({ x: window.__ph3d.me.pos.x, y: window.__ph3d.me.pos.y }));
  let shown = false;
  if (folk.length > 0) {
    for (let k = 0; k < 3; k++) {
      folk = await findFolk();
      if (folk.length === 0) break;
      await page.touchscreen.tap(folk[0].x, folk[0].y);
      await page.waitForTimeout(k < 2 ? 1500 : 900);
    }
    shown = await page.evaluate(() => {
      let g = null;
      window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'park-life') g = o; });
      let n = 0;
      g?.traverse((o) => { if (o.type === 'Sprite' && o.visible) n++; });
      return n;
    });
  }
  const after = await page.evaluate(() => ({ x: window.__ph3d.me.pos.x, y: window.__ph3d.me.pos.y, panel: !!document.querySelector('.ui-panel.side-panel:not([hidden])') }));
  console.log(w, 'bubbles visible after tap', shown, 'moved', Math.hypot(after.x - before.x, after.y - before.y).toFixed(1), 'panel', after.panel);
  await page.screenshot({ path: `${out}/weigh-talk-${w}.png` });
  await ctx.close();
}

await run(412, 915);
await run(360, 780);
console.log('errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();
