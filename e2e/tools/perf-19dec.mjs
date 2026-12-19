// PERF 19 DEC (coder): renderer.info numbers + uncapped frame time for places perf3d.mjs does not enter: castle square (plain and
// ?season=midwinter), the land with placed finds and poured water, the crypt with an elder beside plain foes. Phone 360x780 @2.
// Usage: node e2e/tools/perf-19dec.mjs <port> [basePath=/]   (a `vite preview` of a build serves the 3D game as /; dev server: /three.html)
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5493';
const base = process.argv[3] ?? '/';
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const rows = [];
const MEASURE = () =>
  new Promise((res) => {
    const r = window.__ph3d.stage.renderer;
    const d = [];
    let last = 0;
    const t0 = performance.now();
    const tick = (now) => {
      if (last) d.push(now - last);
      last = now;
      if (now - t0 < 4000) return requestAnimationFrame(tick);
      d.sort((a, c) => a - c);
      const i = r.info;
      let tris = i.render.triangles, calls = i.render.calls;
      res({ calls, tris, programs: i.programs?.length ?? 0, geometries: i.memory.geometries, textures: i.memory.textures, p50: d[Math.floor(d.length * 0.5)], p95: d[Math.floor(d.length * 0.95)], px: r.getPixelRatio() });
    };
    requestAnimationFrame(tick);
  });
async function boot(extra) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}${base}?notitle&e2e&stage=0${extra}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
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
  return { ctx, page, errs };
}
const rec = async (name, page, errs) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  const m = await page.evaluate(MEASURE);
  rows.push({ name, ...m, errs: errs.length });
  console.log(JSON.stringify(rows.at(-1)));
};

for (const [name, extra] of [['square plain', ''], ['square midwinter', '&season=midwinter']]) {
  const { ctx, page, errs } = await boot(extra);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 }).catch(() => errs.push('not in square'));
  await page.waitForTimeout(3000);
  await rec(name, page, errs);
  await ctx.close();
}

{
  const { ctx, page, errs } = await boot('&hour=12');
  await page.evaluate(() => { const a = window.__ph3d.api; if (!a.state.player.gear.includes('bucket')) a.state.player.gear.push('bucket'); a.state.realm.bucket = 1; });
  for (let t = 0; t < 5; t++) {
    await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
    await page.waitForTimeout(6000);
    if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
  }
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await page.waitForTimeout(1500);
  await rec('land bare', page, errs);
  const KINDS = ['wild_bush', 'berry_bush', 'reed_bundle', 'cattails', 'ice_crystal', 'golden_clover', 'pine_shrub', 'fairy_cap'];
  const placed = await page.evaluate(async (kinds) => {
    const ph = window.__ph3d, a = ph.api, p = a.state.player;
    const mats = { ...p.materials };
    for (const k of kinds) mats[k] = (mats[k] ?? 0) + 3;
    a.state = { ...a.state, player: { ...p, materials: mats } };
    const f = ph.realm.e2e.feet, fx = Math.floor(f.x), fz = Math.floor(f.z);
    let n = 0, i = 0;
    for (let dz = 2; dz <= 6; dz++) for (let dx = -4; dx <= 4; dx++) {
      const x = fx + dx, z = fz + dz;
      let y = 23;
      while (y > 0 && ph.realm.e2e.kindAt(x, y, z) === 'air') y--;
      const r = await a.realmPlace({ x, y, z, n: [0, 1, 0] }, kinds[i % kinds.length]);
      if (r.kind === 'placed') { n++; i++; }
    }
    await ph.realm.e2e.resync?.();
    return n;
  }, KINDS);
  await page.waitForTimeout(1500);
  await rec(`land with ${placed} placed finds`, page, errs);
  // Fill the bucket at the nearest natural water, then pour several times.
  const poured = await page.evaluate(async () => {
    const ph = window.__ph3d, r = ph.realm.e2e, g = r.grid, c = r.cell;
    ph.realm.select('@bucket');
    let best = null;
    for (let z = c.z - 20; z <= c.z + 20; z++) for (let x = c.x - 20; x <= c.x + 20; x++) for (let y = g.h - 2; y > 0; y--) {
      const id = g.cells[(y * g.d + z) * g.w + x];
      if (id === 0) continue;
      if (id === 255) { const d = Math.hypot(x - c.x, z - c.z); if (!best || d < best.d) best = { x, y, z, d }; }
      break;
    }
    if (!best) return 'no water near';
    r.waterTap(best.x, best.y, best.z);
    await new Promise((ok) => setTimeout(ok, 6000));
    let pours = 0;
    const top = (x, z) => { for (let y = g.h - 2; y > 0; y--) { const id = g.cells[(y * g.d + z) * g.w + x]; if (id !== 0) return id === 255 ? -1 : y; } return -1; };
    const here = top(c.x, c.z);
    for (let dz = 0; dz <= 4 && pours < 6; dz++) for (let dx = -3; dx <= 3 && pours < 6; dx++) {
      const x = c.x + dx, z = c.z + dz, y = top(x, z);
      if (y !== here) continue;
      const before = (ph.api.state.realm.water ?? []).length;
      r.waterTap(x, y, z);
      await new Promise((ok) => setTimeout(ok, 1500));
      if ((ph.api.state.realm.water ?? []).length > before) pours++;
    }
    return { pours, poured: (ph.api.state.realm.water ?? []).length };
  });
  console.log('pour', JSON.stringify(poured));
  await page.waitForTimeout(2000);
  await rec('land + finds + poured water', page, errs);
  await ctx.close();
}

{
  const { ctx, page, errs } = await boot('&square=0');
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(900);
  for (let i = 0; i < 2; i++) {
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const st = window.__ph3d.api.state, r = st.run, p = r.player;
    const foe = (id, kind, dx, dy, elder) => ({ id, kind, mimic: false, hp: 99, maxHp: elder ? 160 : 99, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: 99999, path: [], repathMs: 0, elder });
    st.run = { ...r, hp: 999, enemies: [foe(9001, 'skeleton', -40, -64, false), foe(9002, 'skeleton', 40, -64, true), foe(9003, 'slime', -40, -112, false), foe(9004, 'slime', 40, -112, true)] };
  });
  await page.waitForTimeout(1200);
  await rec('crypt + elder skeleton/slime beside plain', page, errs);
  await ctx.close();
}
await b.close();
console.log('\n| scene | draw calls | triangles | programs | geometries | textures | frame p50 / p95 ms | px | errors |\n|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.name} | ${r.calls} | ${r.tris} | ${r.programs} | ${r.geometries} | ${r.textures} | ${r.p50?.toFixed(1)} / ${r.p95?.toFixed(1)} | ${r.px} | ${r.errs} |`);
