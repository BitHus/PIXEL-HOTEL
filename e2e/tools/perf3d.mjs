// PERF 3D (coder, 2 Dec, ROADMAP 2.9 / docs/PERF-2DEC.md): a repeatable headless measurement of the 3D game.
// Loads the tavern, the realm (?world=one), the crypt and the mine at 360 x 780 DPR 2 (phone) and 1280 x 800 DPR 1 (PC) and records
// draw calls, triangles, programs, geometries, textures, JS heap and frame time p50 / p95 / p99 over IDLE_MS of idle and WALK_MS of
// walking (WASD held, a square). Frames are UNCAPPED (no vsync), so a frame time is the real cost of a frame on this machine.
// Usage: node e2e/tools/perf3d.mjs <port> [quality] [gl] [places]
//   dev server first: npx vite --port <port> (in client/). quality = auto|high|medium|low (adds ?quality=, default: none = the game's own pick).
//   gl = gpu (default: the machine's GPU through ANGLE) | swiftshader (CPU, slow but the same on every machine).
//   places = tavern,realm,crypt,mine (default all). Prints one JSON line per run and a markdown table at the end.
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5287';
const quality = process.argv[3] && process.argv[3] !== 'none' ? process.argv[3] : null;
const gl = process.argv[4] ?? 'gpu';
const places = (process.argv[5] ?? 'tavern,realm,crypt,mine').split(',');
const IDLE_MS = Number(process.env.PERF_IDLE_MS ?? 10000);
const WALK_MS = Number(process.env.PERF_WALK_MS ?? 10000);
const VIEWS = [
  { name: 'phone 360x780 @2', width: 360, height: 780, dpr: 2, touch: true },
  { name: 'pc 1280x800 @1', width: 1280, height: 800, dpr: 1, touch: false },
];
const glArgs =
  gl === 'swiftshader'
    ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']
    : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME,
  args: [...glArgs, '--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-precise-memory-info'],
});

/** In the page: counts every frame (rAF deltas) and every renderer.render (CPU ms) until stop(). */
const INSTALL = () => {
  const g = window.__ph3d;
  const r = g.stage.renderer;
  const box = { deltas: [], renderMs: [], last: 0, running: true, info: null };
  if (!r.__perfWrapped) {
    const orig = r.render.bind(r);
    r.render = (s, c) => {
      const t0 = performance.now();
      orig(s, c);
      window.__perfBox?.renderMs.push(performance.now() - t0);
    };
    r.__perfWrapped = true;
  }
  const tick = (now) => {
    if (!box.running) return;
    if (box.last) box.deltas.push(now - box.last);
    box.last = now;
    const i = r.info;
    box.info = { calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length ?? 0, geometries: i.memory.geometries, textures: i.memory.textures };
    requestAnimationFrame(tick);
  };
  const ss = g.stage.shadowStats;
  box.shadow0 = ss ? { ...ss } : null;
  window.__perfBox = box;
  requestAnimationFrame(tick);
};
const COLLECT = () => {
  const b = window.__perfBox;
  b.running = false;
  const pct = (a, p) => {
    const s = [...a].sort((x, y) => x - y);
    return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] : 0;
  };
  const mem = performance.memory;
  const r = window.__ph3d.stage.renderer;
  let lights = 0;
  let shadowLights = 0;
  let pointLights = 0;
  const scene = window.__ph3d.crypt.active ? window.__ph3d.crypt.scene : window.__ph3d.mine.active ? window.__ph3d.mine.scene : window.__ph3d.realm.active ? window.__ph3d.realm.scene : window.__ph3d.stage.scene;
  scene?.traverseVisible?.((o) => {
    if (!o.isLight || o.isAmbientLight || o.isHemisphereLight) return;
    lights++;
    if (o.isPointLight) pointLights++;
    if (o.castShadow) shadowLights++;
  });
  // The worst offenders: visible meshes by triangles (x instances), grouped by the nearest named ancestor (or the geometry type).
  const groups = new Map();
  let casters = 0;
  let meshes = 0;
  scene?.traverseVisible?.((o) => {
    if (!o.isMesh) return;
    meshes++;
    if (o.castShadow) casters++;
    const g = o.geometry;
    const tris = ((g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3) * (o.isInstancedMesh ? o.count : 1);
    let key = g.type;
    for (let p = o; p; p = p.parent) if (p.name) { key = `${p.name} (${g.type})`; break; }
    const e = groups.get(key) ?? { key, tris: 0, meshes: 0, casters: 0 };
    e.tris += tris;
    e.meshes++;
    if (o.castShadow) e.casters++;
    groups.set(key, e);
  });
  const top = [...groups.values()].sort((a, b) => b.tris - a.tris).slice(0, 8).map((e) => `${e.key}: ${Math.round(e.tris)} tris, ${e.meshes} meshes, ${e.casters} cast`);
  return {
    frames: b.deltas.length,
    p50: pct(b.deltas, 50),
    p95: pct(b.deltas, 95),
    p99: pct(b.deltas, 99),
    renderP50: pct(b.renderMs, 50),
    renderP95: pct(b.renderMs, 95),
    ...b.info,
    heapMB: mem ? mem.usedJSHeapSize / 1048576 : null,
    pixelRatio: r.getPixelRatio(),
    shadowMap: r.shadowMap.enabled,
    lights,
    pointLights,
    shadowLights,
    meshes,
    casters,
    // 4.7: share of room frames that redrew the sun's shadow map (null on a build without it, or outside the room).
    shadowRedraw: (() => {
      const s = window.__ph3d.stage.shadowStats;
      const f = s && b.shadow0 ? s.frames - b.shadow0.frames : 0;
      return f > 0 ? (s.redraws - b.shadow0.redraws) / f : null;
    })(),
    top,
    quality: window.__ph3d.stage.quality?.tier ?? null,
    // First load: the JavaScript the page fetched so far (decoded kB; the dev server is unbundled, so read this on a build).
    jsKB: performance.getEntriesByType('resource').filter((e) => /\.m?js(\?|$)/.test(e.name)).reduce((a, e) => a + (e.decodedBodySize || 0), 0) / 1024,
  };
};

async function enterPlace(page, place) {
  if (place === 'tavern' || place === 'realm') return true;
  return page.evaluate(async (place) => {
    const g = window.__ph3d;
    g.api.state.player.level = 5;
    if (place === 'mine') {
      const r = await g.api.mineStart();
      if (r) await g.mine.enter(r, false);
      return !!r;
    }
    const r = await g.api.dungeonStart([]);
    if (r) await g.crypt.enter(r, false);
    return !!r;
  }, place);
}

async function walkSquare(page, ms) {
  const keys = ['w', 'd', 's', 'a'];
  const step = ms / keys.length;
  for (const k of keys) {
    await page.keyboard.down(k);
    await page.waitForTimeout(step);
    await page.keyboard.up(k);
  }
}

const rows = [];
for (const place of places) {
  for (const v of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    const q = new URLSearchParams('notitle&e2e');
    if (place === 'realm') q.set('world', 'one');
    if (quality) q.set('quality', quality);
    await page.goto(`http://localhost:${port}/three.html?${q.toString().replace(/=(?=&|$)/g, '')}`);
    await page.waitForTimeout(2500);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.dispatchEvent('click');
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(3500);
    let ok = true;
    if (place === 'realm') {
      await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
      await page.waitForTimeout(3000);
      ok = await page.evaluate(() => window.__ph3d.realm.active);
    } else ok = await enterPlace(page, place);
    await page.waitForTimeout(3000);
    // Keep the crypt hero alive through the 20 s (a measurement, not a fight).
    const keepAlive = place === 'crypt' ? setInterval(() => void page.evaluate(() => { const r = window.__ph3d.api.state.run; if (r) r.hp = Math.max(r.hp ?? 0, 30); }).catch(() => {}), 1000) : null;
    // Close any card in the way of WASD.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.evaluate(INSTALL);
    await page.waitForTimeout(IDLE_MS);
    const idle = await page.evaluate(COLLECT);
    await page.evaluate(INSTALL);
    await walkSquare(page, WALK_MS);
    const walk = await page.evaluate(COLLECT);
    if (keepAlive) clearInterval(keepAlive);
    for (const [phase, m] of [['idle', idle], ['walk', walk]]) {
      const row = { place, view: v.name, phase, ok, errors: errors.length, ...m };
      rows.push(row);
      console.log(JSON.stringify(row));
    }
    await ctx.close();
  }
}
await browser.close();

const f = (n, d = 1) => (n === null || n === undefined ? 'n/a' : Number(n).toFixed(d));
console.log(`\nquality=${quality ?? 'default'} gl=${gl} idle ${IDLE_MS} ms, walk ${WALK_MS} ms (uncapped frames)\n`);
console.log('| place | view | phase | tier | px ratio | draw calls | triangles | programs | geometries | textures | lights (point / shadow) | heap MB | JS kB | frame p50 / p95 / p99 ms | render() CPU p50 / p95 ms | shadow redraw |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  console.log(
    `| ${r.place}${r.ok ? '' : ' (not entered)'} | ${r.view} | ${r.phase} | ${r.quality ?? '-'} | ${f(r.pixelRatio, 2)} | ${r.calls} | ${r.triangles} | ${r.programs} | ${r.geometries} | ${r.textures} | ${r.lights} (${r.pointLights} / ${r.shadowLights}) | ${f(r.heapMB, 0)} | ${f(r.jsKB, 0)} | ${f(r.p50)} / ${f(r.p95)} / ${f(r.p99)} | ${f(r.renderP50, 2)} / ${f(r.renderP95, 2)} | ${r.shadowRedraw === null ? "-" : Math.round(r.shadowRedraw * 100) + "%"} |`,
  );
}
