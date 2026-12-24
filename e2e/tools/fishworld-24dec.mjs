// FISHING IN THE WORLD (24 Dec): plays real casts by the button's own word (Hold to reel / Let go!) and keeps frames of every pose.
// node e2e/tools/fishworld-24dec.mjs <port> <outdir> [w] [h] [casts] [slow] [still] ; the view turns between casts (SPOT=0 = always the pier spot by the lamp)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4793', out = 'tools/out/fishworld', w = '360', h = '780', casts = '3', slow = '1', still = ''] = process.argv.slice(2);
const [W, H] = [Number(w), Number(h)];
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
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=12&weather=clear`, { timeout: 120000 });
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
  const cdp = await ctx.newCDPSession(page);
  if (Number(slow) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(slow) });
  let shots = [];
  cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  const ray = '({ intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } })';
  const CASTS = [[[176, 208], [300, 150]], [[336, 176], [300, 90]], [[304, 304], [430, 200]], [[272, 48], [300, 200]]];
  for (let i = 0; i < Number(casts); i++) {
    if (i > 0) {
      await page.keyboard.press('Escape');
      await wait(600);
      await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700);
    }
    const [stand, tap] = CASTS[process.env.SPOT ? Number(process.env.SPOT) : i % CASTS.length];
    await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x, y }); if (p) me.follow(p, null, false); }, stand);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
    await wait(300);
    shots = [];
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H });
    // The player: a thumb on the real button, 0.18 s late, that only reads the button's word. Every frame logs what the world shows.
    await page.evaluate(([[x, y], r]) => {
      const { lake, me } = window.__ph3d;
      const log = (window.__log = []);
      const go = document.querySelector('.fish-go');
      const press = (on) => go.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { bubbles: true, pointerId: 1 }));
      let down = false, tapped = false, last = performance.now(), seen = false;
      const tick = (t) => {
        const d = lake.fishDebug();
        if (d) seen = true;
        log.push([performance.timeOrigin + t, Math.round(t - last), d?.phase ?? (seen ? 'end' : 'walk'), me.c.gestureNow, go.textContent]);
        last = t;
        if (d?.phase === 'bite' && !tapped) { tapped = true; setTimeout(() => { press(true); down = true; }, 300); }
        if (d?.phase === 'reel') {
          const want = !go.textContent.startsWith('Let');
          if (want !== down) { down = want; setTimeout(() => press(want), 180); }
        }
        if (!window.__stopLog) requestAnimationFrame(tick);
      };
      window.__stopLog = false;
      requestAnimationFrame(tick);
      lake.tap(eval(r), { x, y });
    }, [tap, ray]);
    await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase, null, { timeout: 20000 });
    await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { timeout: 90000, polling: 'raf' });
    await wait(2400);
    await cdp.send('Page.stopScreencast');
    const log = await page.evaluate(() => { window.__stopLog = true; return window.__log; });
    const gaps = log.slice(5).map((l) => l[1]).sort((a, b) => a - b);
    const n = (g) => log.filter((l) => l[3] === g).length;
    console.log(`cast ${i}: frames ${log.length}, p50 ${gaps[gaps.length >> 1]} ms, p95 ${gaps[Math.floor(gaps.length * 0.95)]} ms, worst ${gaps.at(-1)} ms; poses`, ['cast', 'angle', 'bite', 'reel', 'land', 'showfish', 'holdup'].map((g) => `${g}:${n(g)}`).join(' '), '| button changes', log.filter((l, k) => k && l[4] !== log[k - 1][4]).length, '| reel s', (log.filter((l) => l[2] === 'reel').reduce((a, l) => a + l[1], 0) / 1000).toFixed(1));
    const t0 = log[0][0];
    const near = (t) => log.reduce((b, l) => (Math.abs(l[0] - t) < Math.abs(b[0] - t) ? l : b));
    let kept = -1e9;
    for (const [t, data] of shots) {
      const l = near(t);
      if (t - kept < (l[3] === 'reel' ? 120 : 60)) continue;
      kept = t;
      writeFileSync(`${out}/${W}-c${i}-${String(Math.round(t - t0)).padStart(5, '0')}-${l[3] ?? 'none'}${l[4].startsWith('Let') ? '-ease' : ''}.jpg`, Buffer.from(data, 'base64'));
    }
  }
  console.log('errors', errors);
} finally {
  await browser.close();
}
