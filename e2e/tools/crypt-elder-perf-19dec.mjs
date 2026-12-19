// CRYPT ELDER PERF 19 DEC (coder): isolates the elder cost in a crypt floor. Same boot and foes as perf-19dec.mjs, but several
// variants in ONE page, each measured in 3 windows of 3 s (warm-up shows as a slow first window): no foes, 4 plain, 2 plain + 2 elders,
// then both again. Phone 360x780 @2, uncapped frames. (`hide` pokes are kept for a later look; a per-frame traverse adds its own cost.)
// Usage: node e2e/tools/crypt-elder-perf-19dec.mjs <port> [basePath=/]   (vite preview of a build: /; dev server: /three.html)
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5493';
const base = process.argv[3] ?? '/';
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const MEASURE = (ms) =>
  new Promise((res) => {
    const r = window.__ph3d.stage.renderer;
    const d = [];
    let last = 0;
    const t0 = performance.now();
    const tick = (now) => {
      if (last) d.push(now - last);
      last = now;
      if (now - t0 < ms) return requestAnimationFrame(tick);
      d.sort((a, c) => a - c);
      const i = r.info;
      res({ calls: i.render.calls, tris: i.render.triangles, programs: i.programs?.length ?? 0, n: d.length, p50: +d[Math.floor(d.length * 0.5)].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), max: +d.at(-1).toFixed(1) });
    };
    requestAnimationFrame(tick);
  });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}${base}?notitle&e2e&stage=0&square=0`, { timeout: 240000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
await page.waitForTimeout(900);
for (let i = 0; i < 2; i++) {
  const yes = page.locator('.confirm-yes').first();
  if (await yes.count()) await yes.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(1500);
await page.keyboard.press('Escape');

const setFoes = (mode) =>
  page.evaluate((mode) => {
    const st = window.__ph3d.api.state, r = st.run, p = r.player;
    const foe = (id, kind, dx, dy, elder) => ({ id, kind, mimic: false, hp: 99, maxHp: elder ? 160 : 99, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: 99999, path: [], repathMs: 0, elder });
    const base = mode === 'none' ? [] : [foe(9001, 'skeleton', -40, -64, false), foe(9003, 'slime', -40, -112, false)];
    const extra = mode === 'none' ? [] : [foe(mode === 'plain' ? 9005 : 9002, 'skeleton', 40, -64, mode !== 'plain'), foe(mode === 'plain' ? 9006 : 9004, 'slime', 40, -112, mode !== 'plain')];
    st.run = { ...r, hp: 999, enemies: [...base, ...extra] };
  }, mode);
// Hide one part of every elder (draw-only poke to find the cost; the game redraws visibility each frame for embers, so it is re-applied per frame).
const hide = (what) =>
  page.evaluate((what) => {
    const scene = window.__ph3d.stage.scene;
    cancelAnimationFrame(window.__hideRaf ?? 0);
    if (!what) return;
    const step = () => {
      scene.traverse((o) => {
        if (what === 'embers' && o.name === 'embers') o.visible = false;
        if (what === 'hull' && o.name?.endsWith(':hull')) o.visible = false;
        if (what === 'tag' && o.isSprite && o.renderOrder === 12) o.visible = false;
      });
      window.__hideRaf = requestAnimationFrame(step);
    };
    step();
  }, what);

const rows = [];
for (const [name, mode, h] of [
  ['no foes', 'none', null],
  ['4 plain', 'plain', null],
  ['2 plain + 2 elders', 'elder', null],
  ['4 plain again', 'plain', null],
  ['2 plain + 2 elders again', 'elder', null],
]) {
  await hide(null);
  await setFoes(mode);
  await page.waitForTimeout(800);
  await hide(h);
  const w = [];
  for (let k = 0; k < 3; k++) w.push(await page.evaluate(MEASURE, 3000));
  rows.push({ name, w });
  console.log(name, JSON.stringify(w));
}
await b.close();
console.log('\n| variant | calls | tris | programs | p50 / p95 / max ms (window 1, 2, 3) |\n|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.name} | ${r.w[2].calls} | ${r.w[2].tris} | ${r.w[2].programs} | ${r.w.map((x) => `${x.p50} / ${x.p95} / ${x.max}`).join(' ; ')} |`);
console.log('errors', errs.length, errs.slice(0, 3));
