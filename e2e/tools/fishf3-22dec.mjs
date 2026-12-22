// F3 + F4 look: casts from beside and on the pier toward its other side at four camera angles: the line keeps off the planks, scenery in front
// opens a window, the fish shows its style after the hook. node e2e/tools/fishf3-22dec.mjs <port> <outdir> [w] [h] [casts]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4791', out = 'tools/out/fishf1', w = '360', h = '780', casts = '4', still] = process.argv.slice(2);
const W = Number(w);
const H = Number(h);
const touch = W < 700;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block', reducedMotion: still ? 'reduce' : 'no-preference' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) {
    await name.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) {
      await page.getByText(t).first().click().catch(() => {});
      await wait(900);
    }
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  await page.evaluate(() => {
    window.__ph3d.places.enterPark();
    const a = window.__ph3d.api;
    if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
  });
  await wait(4500);
  const S = (n) => page.screenshot({ path: `${out}/${W}${still ? 's' : ''}-${n}.png` });
  const info = () =>
    page.evaluate(() => {
      const { lake, rig, me } = window.__ph3d;
      const d = lake.fishDebug();
      const V = me.c.root.position.constructor;
      const px = (x, y, z) => { const p = rig.toScreen(new V(x, y, z)); return [Math.round(p.x), Math.round(p.y)]; };
      const bar = document.querySelector('.fish-bar:not([hidden])')?.getBoundingClientRect();
      const r = me.c.root.position;
      return { phase: d?.phase, zoom: +rig.camera.zoom.toFixed(2), me: px(r.x, 0, r.z), bob: d && px(d.x, d.y, d.z), bobPx: d && Math.round((window.innerHeight * rig.camera.zoom / 14) * 0.24 * 2.4), bar: bar && [Math.round(bar.top), Math.round(bar.height)] };
    });
  const vis = () =>
    page.evaluate(() => [...document.querySelectorAll('#ui > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.left < innerWidth && r.top < innerHeight && r.right > 0 && r.bottom > 0 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).map((e) => e.className.toString().slice(0, 60)).join(' | '));
  const CASTS = [[[176, 208], [300, 120]], [[272, 48], [300, 230]], [[336, 176], [270, 212]], [[304, 304], [470, 120]]];
  const reel = () => page.evaluate(() => {
    const { lake } = window.__ph3d;
    let down = false;
    const id = setInterval(() => {
      const d = lake.fishDebug();
      const b = document.querySelector('.fish-box');
      const f = document.querySelector('.fish-fish');
      if (!d) { if (down) lake.release(); return clearInterval(id); }
      if (d.phase !== 'reel') return;
      const want = parseFloat(b.style.left) + parseFloat(b.style.width) / 2 < parseFloat(f.style.left) && (d.tension ?? 0) < 0.5;
      if (want !== down) { if (want) lake.press(null, null, null); else lake.release(); down = want; }
    }, 30);
  });
  for (let i = 0; i < Number(casts); i++) {
    if (i > 0) {
      await page.keyboard.press('Escape');
      await wait(600);
      await page.keyboard.down('c');
      await wait(900);
      await page.keyboard.up('c');
      await wait(700);
    }
    const [stand, tap] = CASTS[i % CASTS.length];
    await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x, y }); if (p) me.follow(p, null, false); }, stand);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
    await wait(300);
    await page.evaluate(([x, y]) => window.__ph3d.lake.tap({ intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } }, { x, y }), tap);
    await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase, null, { timeout: 20000 });
    await wait(1300);
    await S(`y${i}-1-wait`);
    console.log(i, stand, '->', tap, JSON.stringify(await page.evaluate(() => { const { me, lake } = window.__ph3d; const d = lake.fishDebug(); return { at: [me.pos.x, me.pos.y].map(Math.round), bob: d && [Math.round(d.x * 32), Math.round(d.z * 32)] }; })), JSON.stringify(await info()));
    await page.waitForFunction(() => { const p = window.__ph3d.lake.fishDebug()?.phase; return p === 'bite' || !p; }, null, { timeout: 30000, polling: 'raf' });
    const t0 = Date.now();
    await page.evaluate(() => { window.__ph3d.lake.press(null, null, null); window.__ph3d.lake.release(); });
    await reel();
    await wait(450);
    const f = await page.evaluate(() => { const d = window.__ph3d.lake.fishDebug(); return d && [d.catchId, d.fight]; });
    await S(`y${i}-2-hook`);
    await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { timeout: 60000, polling: 'raf' });
    console.log('  ', JSON.stringify(f), 'reel ms', Date.now() - t0);
    await wait(1300);
    await S(`y${i}-3-catch`);
  }
  console.log('errors', errors);
} finally {
  await browser.close();
}
