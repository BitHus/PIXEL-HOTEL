// Outside round the tavern and the hotel room: the same views before and after, and the cost per view.
// node e2e/tools/outside-24dec.mjs <port> <outDir> [--only=tavern,hotel] [--yaws=0,90,180,270] [--zooms=0,0.6,0.35] [--query=season=midwinter&hour=21] [--tag=x] [--pc]
// --date=2027-06-15 moves the clock (seasons); --cpu=4 slows the processor and measures frame times.
// zoom 0 = the view the player arrives in. The yaw is added to that first view.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [port, out, ...rest] = process.argv.slice(2);
const opt = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const only = opt('only', 'tavern,hotel').split(','), yaws = opt('yaws', '0,90,180,270').split(',').map(Number), zooms = opt('zooms', '0,0.6,0.35').split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
const pc = rest.includes('--pc');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: pc ? { width: 1280, height: 800 } : { width: 360, height: 780 }, hasTouch: !pc, isMobile: !pc, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
if (opt('date', '')) await ctx.addInitScript((d) => { const O = Date, k = O.parse(d) - O.now(); window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + k); } static now() { return O.now() + k; } }; }, opt('date', '') + 'T10:00:00Z');
const page = await ctx.newPage();
if (opt('cpu', '')) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(opt('cpu', '1')) });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) console.log(m.text().slice(0, 900)); });
const wait = (ms) => page.waitForTimeout(ms);
for (const place of only) {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&notitle&${opt('query', '')}`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) { await name.fill('Robin'); for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await wait(900); } }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  if (place !== 'tavern') await page.evaluate((p) => window.__ph3d.places.goPlace(p), place);
  await wait(4500);
  if (!opt('ui', '')) await page.addStyleTag({ content: 'body > *:not(:has(canvas)):not(canvas), #ui, .ui-panel { visibility: hidden !important; }' });
  const home = await page.evaluate(() => window.__ph3d.rig.yaw);
  for (const z of zooms) for (const y of yaws) {
    await page.evaluate(([h, y, z]) => { const r = window.__ph3d.rig; r.faceYaw(h + (y * Math.PI) / 180); if (z) r.zoomBy(z / r.camera.zoom); }, [home, y, z]);
    await wait(1100);
    const info = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const i = window.__ph3d.stage.renderer.info.render; done(`${i.calls} calls ${i.triangles} tris zoom ${window.__ph3d.rig.camera.zoom.toFixed(2)}`); })));
    if (opt('cpu', '')) console.log('  frame ms p50 / p95', await page.evaluate(() => new Promise((done) => { const t = []; let last = 0; const f = (n) => { if (last) t.push(n - last); last = n; if (t.length < 240) requestAnimationFrame(f); else { t.sort((a, b) => a - b); done([t[120], t[228]].map((v) => v.toFixed(1)).join(' / ')); } }; requestAnimationFrame(f); })));
    const f = `${opt('tag', '')}${pc ? 'pc-' : ''}${place}-z${z}-${y}.png`;
    await page.screenshot({ path: `${out}/${f}` });
    console.log(f, info);
  }
}
await b.close();
