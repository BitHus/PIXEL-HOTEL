// FISHING 25 DEC: one whole catch with REAL touches (Chrome touch / mouse events on the screen), as a film, a strip of frames and a frame-time report.
// node e2e/tools/fishfilm-25dec.mjs <port> <outdir> <name> [w=360] [h=780] [slow=1] [seed=5]
// A thumb casts by tapping the water, taps at the bite REACT ms after it, then holds while the box is left of the fish.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4871', out = 'tools/out/fishfilm', name = 'new', w = '360', h = '780', slow = '1', seed = '5'] = process.argv.slice(2);
const [W, H] = [Number(w), Number(h)];
const touch = W < 700;
const REACT = Number(process.env.REACT ?? 650);
const ANYWHERE = process.env.ANYWHERE === '1'; // hold on the water instead of on the button
const dir = `${out}/${name}`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const film = process.env.FILM === '1';
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.DPR ?? 1), hasTouch: touch, isMobile: touch, serviceWorkers: 'block', locale: 'en-US', ...(film ? { recordVideo: { dir, size: { width: W, height: H } } } : {}) });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript((s) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    window.__seed = () => { let a = s >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  }, Number(seed));
  const page = await ctx.newPage();
  const t00 = Date.now();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e${process.env.STORY === '1' ? '&story=1' : ''}&stage=0&hour=12&weather=clear`, { timeout: 120000 });
  const nameBox = page.getByLabel('Display name');
  await Promise.race([nameBox.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await nameBox.count()) {
    await nameBox.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await wait(900); }
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  await page.evaluate(() => {
    window.__ph3d.places.enterPark();
    const a = window.__ph3d.api;
    if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
  });
  await wait(4500);
  await page.evaluate(async () => { const { api, me } = window.__ph3d; const p = await api.walk({ x: 272, y: 48 }); if (p) me.follow(p, null, false); });
  await wait(300);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
  await wait(900);
  const cdp = await ctx.newCDPSession(page);
  if (Number(slow) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(slow) });
  let isDown = false;
  const down = async (p) => { if (isDown) return; isDown = true; await (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...p }] }) : (async () => { await page.mouse.move(p.x, p.y); await page.mouse.down(); })()); };
  const up = async () => { if (!isDown) return; isDown = false; await (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up()); };
  const shots = [];
  if (process.env.STRIP === '1') {
    cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W * 3, maxHeight: H * 3 });
  }
  await page.evaluate(() => {
    window.__seed();
    const { lake, me } = window.__ph3d;
    const log = (window.__log = []);
    let last = performance.now();
    // From the style text: asking for its rectangle forced a layout every frame (25 Dec: 15% of the slowed processor went to this film).
    const x = (sel) => { const m = /translateX\(([-\d.]+)px/.exec(document.querySelector(sel)?.style.transform ?? ''); return m ? Number(m[1]) : null; };
    const tick = (t) => {
      const d = lake.fishDebug();
      log.push({ at: performance.timeOrigin + t, ms: t - last, phase: d?.phase ?? null, y: d?.y ?? null, bite: d?.biteMs ?? 0, pose: me.c.gestureNow, box: x('.fish-lane-box'), fish: x('.fish-lane-fish') });
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // The cast: a real tap on the water, at a pond point well inside the picture (AT=x,y in room pixels chooses it).
  const water = await page.evaluate(([W, H, at]) => {
    const { rig, me } = window.__ph3d;
    const scr = (x, y) => { const v = me.c.root.position.clone(); v.set(x / 32, -0.14, y / 32); return rig.toScreen(v); };
    for (const [x, y] of at ? [at] : [[330, 120], [300, 112], [300, 128], [360, 110], [400, 100]]) { const p = scr(x, y); if (at || (p.x > 40 && p.x < W - 40 && p.y > 90 && p.y < H - 150)) return { ...p, wx: x, wy: y }; }
    return { ...scr(330, 120), wx: 330, wy: 120 };
  }, [W, H, process.env.AT ? process.env.AT.split(',').map(Number) : null]);
  // IDLE=1: the same place on the same (slowed) processor before the cast, to tell the scene's own cost from the fishing's.
  if (process.env.IDLE) { await wait(4000); const i = (await page.evaluate(() => window.__log.splice(0))).slice(5).map((l) => l.ms).sort((a, b) => a - b); console.log('idle p50', i[i.length >> 1]?.toFixed(1), 'p95', i[Math.floor(i.length * 0.95)]?.toFixed(1), 'worst', i.at(-1)?.toFixed(1)); }
  if (process.env.TRACE) await browser.startTracing(page, { path: `${dir}/trace.json`, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink.user_timing', ...(process.env.TRACE === '2' ? ['disabled-by-default-devtools.timeline.invalidationTracking', 'disabled-by-default-devtools.timeline.stack'] : [])] });
  if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  await down({ x: water.x, y: water.y }); await wait(60); await up();
  await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase, null, { timeout: 20000 }).catch(async (e) => { await page.screenshot({ path: `${dir}/no-cast.png` }); console.log('no cast', water, await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent)), errors); throw e; });
  await wait(1500);
  const lands = await page.evaluate(() => { const d = window.__ph3d.lake.fishDebug(); return d ? { x: Math.round(d.x * 32), y: Math.round(d.z * 32) } : null; });
  console.log('tapped', water.wx, water.wy, 'at screen', Math.round(water.x), Math.round(water.y), 'bobber at', lands);
  await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase === 'bite', null, { timeout: 20000, polling: 'raf' });
  await wait(REACT);
  const btn = await page.evaluate(() => { const r = document.querySelector('.fish-go').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const thumb = ANYWHERE ? { x: W / 2, y: H * 0.3 } : btn;
  await down(thumb);
  for (;;) {
    const s = await page.evaluate(() => { const p = window.__ph3d.api; const s = p.fishing ?? p.fishSession ?? p.lake?.session ?? null; const d = window.__ph3d.lake.fishDebug(); return d ? { phase: d.phase, box: d.boxPos ?? s?.boxPos, vel: d.boxVel ?? s?.boxVel ?? 0, fish: d.fishPos ?? s?.fishPos, tension: d.tension ?? 0, word: document.querySelector('.fish-go')?.textContent } : null; });
    if (!s) break;
    if (s.phase === 'reel') {
      const want = s.box === undefined ? !s.word.startsWith('Let') : s.tension < 0.6 && s.box + s.vel * 0.15 < s.fish;
      if (want) await down(thumb); else await up();
    }
    await wait(45);
  }
  await up();
  await wait(3200);
  if (process.env.TRACE) await browser.stopTracing();
  if (process.env.PROF) writeFileSync(`${dir}/prof.cpuprofile`, JSON.stringify((await cdp.send('Profiler.stop')).profile));
  if (shots.length) await cdp.send('Page.stopScreencast');
  const log = await page.evaluate(() => window.__log);
  const line = log.filter((l) => l.phase);
  const g = line.slice(1).map((l) => l.ms).sort((a, b) => a - b);
  const q = (k) => g[Math.min(g.length - 1, Math.floor(g.length * k))]?.toFixed(1);
  const bite = line.filter((l) => l.phase === 'bite');
  // Biggest one-frame step of the bobber's height and of the lane's box and fish: a jump shows here.
  const step = (key, rows) => Math.max(0, ...rows.slice(1).map((l, i) => (l[key] === null || rows[i][key] === null ? 0 : Math.abs(l[key] - rows[i][key])))).toFixed(3);
  const reel = line.filter((l) => l.phase === 'reel').slice(20);
  console.log(JSON.stringify({ name, slow, frames: g.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), worst: q(1), over34: g.filter((x) => x > 34).length, over50: g.filter((x) => x > 50).length, biteShownMs: Math.round(bite.at(-1)?.at - bite[0]?.at), bobberStepBite: step('y', line.filter((l) => l.phase !== 'reel').slice(60)), boxStepPx: step('box', reel), fishStepPx: step('fish', reel), reelS: ((reel.at(-1)?.at - reel[0]?.at) / 1000).toFixed(1), last: await page.evaluate(() => document.querySelector('.catch-show')?.textContent?.slice(0, 80) ?? document.querySelector('.toast')?.textContent), errors }));
  const w0 = log[0]?.at;
  if (process.env.WORST) console.log('worst', log.filter((l) => l.ms > 60).map((l) => `${Math.round(l.at - w0)}:${l.phase ?? '-'}:${Math.round(l.ms)}`).join(' '));
  if (process.env.LOG) writeFileSync(`${dir}/log.json`, JSON.stringify(log));
  const t0 = bite[0]?.at ?? log[0].at;
  let kept = -1e9;
  for (const [t, data] of shots) {
    if (t - kept < 40) continue;
    kept = t;
    const near = log.reduce((b, l) => (Math.abs(l.at - t) < Math.abs(b.at - t) ? l : b));
    const n = Math.round(t - t0);
    writeFileSync(`${dir}/${n < 0 ? 'a-' : 'b+'}${String(Math.abs(n)).padStart(5, '0')}-${near.phase ?? 'none'}.jpg`, Buffer.from(data, 'base64'));
  }
  const video = page.video();
  await ctx.close();
  if (video) { renameSync(await video.path(), `${out}/${name}.webm`); console.log('film', `${out}/${name}.webm`, 'line at s', ((line[0].at - t00) / 1000).toFixed(1)); }
} finally {
  await browser.close();
}
