// DEV: the trees in every place, the same views before and after, with the cost per view (renderer.info: the shadow pass is not in the triangle count of one pass, it is added up by three).
// node e2e/tools/trees-places-24dec.mjs <port> <outDir> [--only=pond,wood,river,gate,square,wall,realm,tavern,hotel,beach] [--yaws=0,90,180,270] [--date=2027-06-15] [--query=hour=12] [--zoom=1]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [port, out, ...rest] = process.argv.slice(2);
const opt = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const SPOTS = { pond: ['park', 13, 12], lawn: ['park', 26, 14], wood: ['park', 27, 46.6], river: ['park', 12, 36], gate: ['park', 37.4, 7.5], square: ['square'], edge: ['square', 4, 24], realm: ['realm'], tavern: ['tavern'], hotel: ['hotel'], beach: ['beach'], dune: ['beach', 82, 5.5], keep: ['beach', 34, 2.5], farm: ['farm'], carnival: ['carnival'] };
const only = opt('only', 'pond,lawn,wood,river,gate,square,realm,tavern').split(','), yaws = opt('yaws', '0,90,180,270').split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: Number(opt('dpr', '1.5')), serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
if (opt('date', '2027-06-15')) await ctx.addInitScript((d) => { const O = Date, k = O.parse(d) - O.now(); window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + k); } static now() { return O.now() + k; } }; }, opt('date', '2027-06-15') + 'T10:00:00Z');
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) console.log(m.text().slice(0, 1500)); });
const wait = (ms) => page.waitForTimeout(ms);
let was = '';
for (const spot of only) {
  const [place, x, z] = SPOTS[spot];
  if (place !== was) {
    await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&notitle&${opt('query', 'hour=12')}`, { timeout: 120000 });
    const name = page.getByLabel('Display name');
    await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
    if (await name.count()) { await name.fill('Robin'); for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await wait(900); } }
    await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
    await wait(2500);
    await page.evaluate((p) => { const h = window.__ph3d.places; if (p === 'square') return h.square()?.enter('tavern'); if (p === 'park') return h.enterPark(); if (p === 'beach') return h.enterBeach?.(); if (p === 'carnival') return h.enterCarnival?.(); if (p !== 'tavern') return h.goPlace(p); }, place);
    await wait(5000);
    await page.addStyleTag({ content: 'body > *:not(:has(canvas)):not(canvas), #ui, .ui-panel { visibility: hidden !important; }' });
    was = place;
  }
  if (x) {
    await page.evaluate(([a, c]) => { const p = window.__ph3d; if (p.me.teleport) p.me.teleport({ x: a * 32, y: c * 32 }); else if (p.view.room.id === -130) { p.me.pos.x = a * 32; p.me.pos.y = c * 32; p.rig.jumpTo({ x: a, z: c }); } }, [x, z]);
    const near = await page.evaluate(async ([a, c]) => { const p = window.__ph3d; const path = await p.api.walk({ x: a * 32, y: c * 32 }).catch(() => null); if (path) p.me.follow(path, null, false); return !!path; }, [x, z]);
    if (!near) console.log('no path', spot);
    let last = ''; for (let i = 0; i < 40; i++) { await wait(700); const q = JSON.stringify(await page.evaluate(() => window.__ph3d.me.pos)); if (q === last) break; last = q; }
  }
  // On the land: look at the grown tree with the most neighbours.
  if (place === 'realm') { console.log(await page.evaluate(() => { const l = window.__ph3d.realm.e2e.trees().list.filter((t) => t.stage === 'grown'); const n = (t) => l.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) < 6).length; const t = l.sort((a, b) => n(b) - n(a))[0]; if (t) window.__ph3d.rig.jumpTo({ x: t.x + 1, z: t.z + 2 }); return t ? `boom ${t.x},${t.z} ${l.length} bomen` : 'geen boom'; })); await wait(1500); }
  const home = await page.evaluate(() => window.__ph3d.rig.yaw);
  for (const y of yaws) {
    await page.evaluate(([h, y, z]) => { const r = window.__ph3d.rig; r.faceYaw(h + (y * Math.PI) / 180); if (z) r.zoomBy(z / r.camera.zoom); }, [home, y, Number(opt('zoom', '0'))]);
    await wait(1200);
    const info = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const i = window.__ph3d.stage.renderer.info.render; done(`${i.calls} calls ${i.triangles} tris zoom ${window.__ph3d.rig.camera.zoom.toFixed(2)}`); })));
    await page.screenshot({ path: `${out}/${spot}-${y}.png` });
    console.log(`${spot}-${y}`, info);
  }
  await page.evaluate((h) => window.__ph3d.rig.faceYaw(h), home);
}
await b.close();
