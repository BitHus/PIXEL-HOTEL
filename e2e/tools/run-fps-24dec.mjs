// P24-4 (24 Dec): frame times standing still and walking in the mine (depth 1) and the crypt (floor 1), with the CPU time of the frame,
// the GPU time (timer query), draw calls, triangles and lights. node e2e/tools/run-fps-24dec.mjs <port> <outdir> [mine|crypt] [--prof]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5487', out = 'tools/out/playfix/fps', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const dpr = Number(process.env.DPR ?? 2);
const browser = await chromium.launch(process.env.PLAIN ? {} : { args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const SEED = { mine: 5, crypt: 1002 };
const MEASURE = async (name) => {
    const { stage } = window.__ph3d;
    const r = stage.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const real = r.render, gaps = [], draw = [], gpu = [], qs = [];
    let lights = null;
    r.render = function (s, c) {
      const q = ext && gl.createQuery();
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const t0 = performance.now();
      real.call(r, s, c);
      draw.push(performance.now() - t0);
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); }
      if (!lights) { lights = { point: 0, pointOn: 0, dir: 0, spot: 0 }; s.traverseVisible((o) => { if (o.isPointLight) { lights.point++; if (o.intensity > 0) lights.pointOn++; } if (o.isDirectionalLight) lights.dir++; if (o.isSpotLight) lights.spot++; }); }
    };
    let last = 0;
    const cap = 240;
    await new Promise((ok) => { const f = (n) => { if (last) gaps.push(n - last); last = n; gaps.length < cap ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); });
    r.render = real;
    await new Promise((ok) => setTimeout(ok, 300));
    for (const q of qs) if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    const st = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? { med: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s.at(-1).toFixed(1) } : null; };
    const i = r.info;
    return { name, frame: st(gaps), drawCpu: st(draw), gpu: st(gpu), calls: i.render.calls, tris: i.render.triangles, programs: i.programs.length, lights, px: [gl.drawingBufferWidth, gl.drawingBufferHeight], gpuName: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL).slice(0, 60) };
};
let shared = false;
for (const place of ['mine', 'crypt']) {
  if (only && !only.startsWith('--') && only !== place) continue;
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: dpr, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERROR', String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const go = page.locator('button:has-text("Open my tavern")').first();
  if (await go.count()) await go.click().catch(() => {});
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  // CPU=4: four times slower, like a phone (not a real one). RICH=1: a far save (level 30, a full bag).
  if (process.env.RICH) await page.evaluate(() => {
    const { api } = window.__ph3d, s = api.state;
    const materials = { ...s.player.materials };
    for (const k of ['root_ale', 'turnip', 'turnip_seed', 'wood', 'stone', 'copper_ore', 'iron_ore', 'coal', 'bone', 'crystal', 'dirt', 'grass']) materials[k] = 50;
    api.commit({ ...s, player: { ...s.player, staged: false, level: 30, materials } });
  });
  if (process.env.CPU) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU) });
  if (!shared || process.env.CPU) { console.log('tavern', JSON.stringify(await page.evaluate(MEASURE, 'tavern'))); shared = true; }
  await page.evaluate(({ place, s }) => {
    const a = window.__ph3d.api;
    a.state.player.level = 3;
    const real = a.rng;
    let once = true;
    Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), (s - 0.5) / (2 ** 31 - 1)) : real()) });
    void window.__ph3d[place].askEnter();
  }, { place, s: SEED[place] });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4 && !(await page.evaluate((p) => window.__ph3d[p].active, place)); i++) {
    const yes = page.locator('.confirm-take, button:has-text("Take it"), .mine-lift-btn[data-depth="1"], .confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(900);
  }
  await page.waitForFunction((p) => window.__ph3d[p].active, place, { timeout: 20000 }).catch(async (e) => { await page.screenshot({ path: `${out}/fail.png` }); throw e; });
  await page.waitForTimeout(5000);
  const measure = (name) => page.evaluate(MEASURE, name);
  const cdp = process.argv.includes('--prof') ? await ctx.newCDPSession(page) : null;
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  const still = await measure(`${place}-still`);
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    const dt = (profile.endTime - profile.startTime) / profile.samples.length / 1000;
    const byId = new Map(profile.nodes.map((n) => [n.id, n])), self = {};
    for (const s of profile.samples) { const f = byId.get(s).callFrame, k = `${f.functionName || '(anon)'} ${f.url.split('/').pop()?.split('?')[0]}:${f.lineNumber}`; self[k] = (self[k] ?? 0) + dt; }
    console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${v.toFixed(0)}ms ${k}`).join('\n'));
  }
  console.log(JSON.stringify(still));
  if (process.argv.includes('--dom')) {
    // Who writes to the page every frame (style, layout and paint work the draw calls do not show), and what the browser spends on it.
    console.log(JSON.stringify(await page.evaluate(async () => {
      const n = {};
      const name = (e) => (e.nodeType === 1 ? e : e.parentElement)?.closest('[class],[id]')?.outerHTML.slice(0, 70);
      const o = new MutationObserver((l) => { for (const m of l) { const k = `${m.type}:${m.attributeName ?? ''} ${name(m.target)}`; n[k] = (n[k] ?? 0) + 1; } });
      o.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
      let frames = 0;
      await new Promise((ok) => { const f = () => (++frames < 120 ? requestAnimationFrame(f) : ok()); requestAnimationFrame(f); });
      o.disconnect();
      return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${(v / frames).toFixed(2)}/frame ${k}`);
    }), null, 1));
    await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
    await page.waitForTimeout(3000);
    const trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
    const sum = {};
    for (const e of trace) if (e.ph === 'X' && e.dur) { const k = e.name; (sum[k] ??= { ms: 0, n: 0 }).ms += e.dur / 1000; sum[k].n++; }
    console.log(Object.entries(sum).sort((a, b) => b[1].ms - a[1].ms).slice(0, 22).map(([k, v]) => `${v.ms.toFixed(0)}ms x${v.n} ${k}`).join('\n'));
  }
  await page.screenshot({ path: `${out}/${place}.png` });
  // Busy: WASD walking (a new way every 0.5 s) and acting, foes around as the floor has them.
  let on = true;
  const drive = (async () => { const ks = ['w', 'a', 's', 'd']; for (let i = 0; on; i++) { const k = ks[(i * 7 + (i >> 2)) % 4]; await page.keyboard.down(k); await page.waitForTimeout(350); await page.keyboard.press('Space'); await page.waitForTimeout(150); await page.keyboard.up(k); } })();
  const busy = await measure(`${place}-busy`);
  on = false;
  await drive;
  console.log(JSON.stringify(busy));
  await page.screenshot({ path: `${out}/${place}-busy.png` });
  await ctx.close();
}
await browser.close();
