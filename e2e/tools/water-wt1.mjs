// WT1 WATER LOOKS BEAUTIFUL (artist 7 Dec): before / after shots of every place with water at 412x915, day and night, plus draw calls
// and triangles per shot (the whole frame, and the frame without the water meshes: userData.water or the old names).
// node e2e/tools/water-wt1.mjs <port> <tag> [place,place]   places: square, canal, land, lake, farm, crypt
// Dev server: npx vite --port <port> --strictPort in client/. Writes docs/art-sheets/water-wt1/<tag>-<place>-<day|night>.png + <tag>-stats.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5342';
const tag = process.argv[3] ?? 'after';
const only = process.argv[4]?.split(',');
const out = 'docs/art-sheets/water-wt1';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const stats = {};
const errors = [];
const OLD = new Set(['realmWaterChunk', 'pondWater', 'town-water', 'lake-water']);
const isWater = (o) => o.userData?.water === true || OLD.has(o.name);

async function measure(page, sceneExpr) {
  return page.evaluate(([expr, old]) => new Promise((ok) => requestAnimationFrame(() => {
    const ph = window.__ph3d ?? null;
    const renderer = ph ? ph.stage.renderer : window.__town.renderer;
    const { scene, camera } = new Function('ph', `return ${expr}`)(ph);
    const i = renderer.info.render;
    renderer.render(scene, camera);
    const all = { calls: i.calls, tris: i.triangles };
    const water = [];
    const oldSet = new Set(old);
    scene.traverse((o) => (o.userData?.water === true || oldSet.has(o.name)) && o.visible && water.push(o));
    for (const o of water) o.visible = false;
    renderer.render(scene, camera);
    const wo = { calls: i.calls, tris: i.triangles };
    for (const o of water) o.visible = true;
    ok({ ...all, water: { calls: all.calls - wo.calls, tris: all.tris - wo.tris } });
  })), [sceneExpr, [...OLD]]);
}

async function town(name, at, yaw, zoom, night) {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(`http://localhost:${port}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}${night ? '&night=1' : ''}&run=2`);
  await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 180_000 });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => window.__town.info());
  const k = `${name}-${night ? 'night' : 'day'}`;
  stats[k] = { calls: info.calls, tris: info.triangles };
  await page.screenshot({ path: `${out}/${tag}-${k}.png` });
  console.log(k, JSON.stringify(stats[k]));
  await page.close();
}

/** An evaluate that never hangs the tool (a place change that does not resolve). */
const race = (page, fn) => page.evaluate((src) => Promise.race([new Function(`return (${src})()`)(), new Promise((ok) => setTimeout(() => ok('timeout'), 12000))]), String(fn)).then((r) => console.log('step', String(fn).slice(6, 60), r));

async function game() {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    let a = 11;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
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
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  console.log('game ready');
  await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  const shot = async (place, sceneExpr) => {
    for (const night of [false, true]) {
      await page.evaluate((n) => window.__ph3d.stage.setNight(n), night);
      await page.waitForTimeout(1800);
      const k = `${place}-${night ? 'night' : 'day'}`;
      stats[k] = await measure(page, sceneExpr);
      await page.screenshot({ path: `${out}/${tag}-${k}.png` });
      console.log(k, JSON.stringify(stats[k]));
    }
  };
  const want = (p) => !only || only.includes(p);
  if (want('lake')) {
    await race(page, () => window.__ph3d.places.openKind('lakeside'));
    await page.waitForTimeout(5000);
    await shot('lake', '{ scene: ph.stage.scene, camera: ph.rig.camera }');
  }
  if (want('farm')) {
    await race(page, () => window.__ph3d.places.openKind('farm'));
    await page.waitForTimeout(5000);
    await page.evaluate(() => window.__ph3d.rig?.zoomBy?.(0.85));
    // Bring the pond (left of the field) to the middle of the view: the floor follows the "finger".
    await page.evaluate(() => {
      const ph = window.__ph3d;
      const pond = ph.stage.scene.getObjectByName('farm-pond');
      if (!pond) return;
      pond.geometry.computeBoundingSphere();
      const c = pond.localToWorld(pond.geometry.boundingSphere.center.clone());
      const s = ph.rig.toScreen(c);
      ph.rig.pan(206 - s.x, 520 - s.y, true);
    });
    await page.waitForTimeout(1200);
    await shot('farm', '{ scene: ph.stage.scene, camera: ph.rig.camera }');
  }
  if (want('land')) {
    await page.evaluate(() => void window.__ph3d.realm.enter());
    await page.waitForFunction(() => !!window.__ph3d.realm.e2e.grid, null, { timeout: 60000 });
    await page.waitForTimeout(6000);
    const t0 = await page.evaluate(() => {
      const r = window.__ph3d.realm.e2e, g = r.grid, f = r.feet, o = [];
      for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) for (let y = g.h - 2; y > 0; y--) if (g.cells[(y * g.d + z) * g.w + x] === 255) { if (g.cells[((y + 1) * g.d + z) * g.w + x] !== 255) o.push({ x, y, z, d: Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z) }); break; }
      o.sort((a, c) => a.d - c.d);
      const set = new Set(o.map((c) => c.x + ',' + c.z));
      const score = (c) => { let n = 0; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (set.has(c.x + dx + ',' + (c.z + dz))) n++; return n; };
      return o.slice(0, 60).filter((c) => score(c) < 40).sort((a, c) => score(c) - score(a))[0] ?? o[0] ?? null;
    });
    if (t0) await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x, c.y + 1, c.z), new Promise((ok) => setTimeout(() => ok('timeout'), 9000))]), t0);
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__ph3d.realm.zoom(1.1));
    await page.waitForTimeout(1500);
    await shot('land', '{ scene: ph.stage.scene, camera: ph.rig.camera }');
    await page.evaluate(() => window.__ph3d.realm.leave?.());
    await page.waitForTimeout(3000);
  }
  if (want('crypt')) {
    await page.evaluate(() => void window.__ph3d.crypt.askEnter());
    await page.waitForTimeout(900);
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(3000);
    await page.evaluate(() => {
      const run = window.__ph3d.api.state.run;
      run.enemies.length = 0;
      run.player.hp = run.player.maxHp = 999;
    });
    await page.evaluate(() => window.__ph3d.rig?.zoomBy?.(0.75));
    await shot('crypt', '{ scene: ph.crypt.scene, camera: ph.crypt.camera }');
  }
  await ctx.close();
}

try {
  if (!only || only.includes('square')) for (const n of [false, true]) await town('square', [24, 20], 45, 1.05, n);
  if (!only || only.includes('canal')) for (const n of [false, true]) await town('canal', [8, 21], 45, 1.3, n);
  if (!only || ['lake', 'farm', 'land', 'crypt'].some((p) => only.includes(p))) await game();
} finally {
  writeFileSync(`${out}/${tag}-stats.json`, JSON.stringify(stats, null, 1));
  console.log('errors', errors.slice(0, 6).join(' | ').slice(0, 600));
  await browser.close();
}
