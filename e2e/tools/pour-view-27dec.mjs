// POURING OVER THE SHOULDER (27 Dec), played with real touches (or the mouse from 1000 px wide).
// node e2e/tools/pour-view-27dec.mjs <port> <outdir>   (VP=WxH, DRINK=id, LOOK=json of the doll's clothes, SLOW=1: processor 4x slower)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4931', out = 'tools/out/pour-view'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const drink = process.env.DRINK ?? 'root_ale';
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const cdp = await page.context().newCDPSession(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => /THREE|shader|WebGL/i.test(m.text()) && m.type() !== 'log' && errors.push(m.text().slice(0, 600)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}-${vw}.png` });
const down = (p) => (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y).then(() => page.mouse.down()));
const up = () => (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up());
const tap = async (p) => { await down(p); await page.waitForTimeout(50); await up(); };
const wait = (ms) => page.waitForTimeout(ms);
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const state = () => page.evaluate(() => { const { api, tavern, panels, me } = window.__ph3d; const t = api.state.tavern; return { taps: t.taps.map((x) => `${x.slot}:${x.drink}:${x.mugs}`), tray: t.tray.map((m) => (m.perfect ? 'P' : '-')).join(''), queue: t.serveQueue, open: panels.open, waiting: tavern.pour.waiting, close: tavern.pour.closeUp, walking: me.c.walking }; });
const picture = () => page.evaluate(() => { const p = window.__ph3d.tavern.pour.picture; return { ...p, level: +p.level.toFixed(3) }; });
const tapPoint = () => page.evaluate(() => {
  const { view, rig, api } = window.__ph3d;
  const m = view.model(api.state.items.find((i) => i.typeId === 'tap_stand').uid);
  return rig.toScreen(m.localToWorld(m.position.clone().set(-0.31, 0.45, 0.05)));
});
/** Holds until the level stands in the green (or past it), then lets go. */
const pour = async (to = 'window') => {
  // Slow pictures may have let the view go back: walk up again.
  if (!(await state()).close) { await tap(await tapPoint()); await page.waitForFunction(() => window.__ph3d.tavern.pour.waiting, null, { timeout: 20000 }); await wait(400); }
  const at = await mid('.pour3d-hold');
  const t0 = Date.now();
  await down(at);
  await page.waitForFunction((to) => { const p = window.__ph3d.tavern.pour.picture; return to === 'over' ? p.level > 0.97 : to === 'under' ? p.level > 0.25 : p.phase === 'window'; }, to, { polling: 'raf', timeout: 6000 });
  await shot(`${to}-held`);
  await up();
  return Date.now() - t0;
};

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  await page.evaluate(async ({ drink, look }) => {
    const { api, tavern, me } = window.__ph3d;
    const s = api.state;
    const uid = s.items.find((i) => i.typeId === 'tap_stand').uid;
    api.commit({ ...s, tavern: { ...s.tavern, tray: [], taps: [{ standUid: uid, slot: 0, drink, mugs: 9 }] } });
    if (look) me.c.setLook({ ...me.c.look, ...look });
    await tavern.store.refresh();
  }, { drink, look: process.env.LOOK ? JSON.parse(process.env.LOOK) : null });
  if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await shot('room');
  for (let i = 0; i < 4 && (await tapPoint()).x > vw - 40; i++) { await tap({ x: vw * 0.8, y: vh * 0.56 }); await wait(2200); }
  await tap(await tapPoint());
  await page.waitForFunction(() => window.__ph3d.tavern.pour.closeUp, null, { timeout: 20000 });
  for (let i = 0; i < 3; i++) { await wait(60); await shot('glide'); }
  await wait(500);
  await shot('empty');
  if (process.env.ONLY === 'empty') throw new Error('only');
  const hold = await mid('.pour3d-hold');
  // A quick tap pours nothing.
  await tap(hold);
  await wait(150);
  log('quick tap', await state());
  await down(hold);
  await wait(60);
  log('60 ms after the press', await picture());
  for (const f of [140, 200, 200]) { await wait(f); await shot('fill'); }
  await up();
  await wait(60);
  log('60 ms after letting go', await picture());
  await shot('let-go');
  await wait(250);
  await shot('result');
  await wait(500);
  log('after one', await state());
  await shot('next');
  // The next mug: the same button, no walk.
  log('second mug ms', await pour());
  await wait(200);
  await shot('perfect');
  log('after two', await state());
  await wait(600);
  await pour('over');
  await wait(250);
  await shot('over');
  await wait(600);
  log('after over', await state());
  // Nothing pressed (the tray is full): the room comes back by itself.
  const t0 = Date.now();
  await page.waitForFunction(() => !window.__ph3d.tavern.pour.closeUp, null, { timeout: 6000 });
  log('view goes back after ms', Date.now() - t0);
  await wait(150);
  await shot('glide-back');
  await wait(500);
  await shot('back');
  // Frames while pouring.
  await page.evaluate(async () => { const { api, tavern } = window.__ph3d; api.commit({ ...api.state, tavern: { ...api.state.tavern, tray: api.state.tavern.tray.slice(0, 1) } }); await tavern.store.refresh(); });
  await tap(await tapPoint());
  await page.waitForFunction(() => window.__ph3d.tavern.pour.closeUp, null, { timeout: 20000 });
  await wait(500);
  const gaps = page.evaluate(() => new Promise((done) => { const g = []; let last = performance.now(); const f = (now) => { g.push(now - last); last = now; g.length < 90 ? requestAnimationFrame(f) : done(g.slice(2).sort((a, b) => a - b)); }; requestAnimationFrame(f); }));
  await pour('over');
  const g = await gaps;
  log('frame ms median, p95, worst', [g[g.length >> 1], g[Math.floor(g.length * 0.95)], g.at(-1)].map((x) => +x.toFixed(1)), 'calls', await page.evaluate(() => window.__ph3d.stage.renderer.info.render.calls));
  await wait(700);
  await tap(await mid('.pour3d-back'));
  await wait(500);
  log('back button', await state());
  // Walk on at once while a mug could be poured.
  await page.evaluate(async () => { const { api, tavern } = window.__ph3d; api.commit({ ...api.state, tavern: { ...api.state.tavern, tray: api.state.tavern.tray.slice(0, 1) } }); await tavern.store.refresh(); });
  await tap(await tapPoint());
  await page.waitForFunction(() => window.__ph3d.tavern.pour.closeUp, null, { timeout: 20000 });
  await wait(600);
  await tap(await mid('.pour3d-back'));
  await wait(400);
  log('back from the wait', await state());
} catch (e) {
  log('STOP', String(e).slice(0, 300), await state().catch(() => null));
  await shot('stop');
} finally {
  log('errors', [...new Set(errors)].slice(0, 5));
  await browser.close();
}
