// STIRRING OVER THE SHOULDER (27 Dec), played with real touches (or the mouse from 1000 px wide).
// node e2e/tools/pan-view-27dec.mjs <port> <outdir>   (VP=WxH, FOOD=id, LOOK=json of the doll's clothes, SLOW=1: processor 4x slower, ONLY=look: the view, no play, CALM=1)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4967', out = 'tools/out/pan-view'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const food = process.env.FOOD ?? 'potato_stew';
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' })).newPage();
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
const HOLD = '.stir3d-look .pour3d-hold';
const state = () => page.evaluate(() => {
  const { api, tavern, me } = window.__ph3d;
  const c = api.state.tavern.cooks[0];
  return { stirred: c?.stirred ?? false, leftS: c ? +((c.readyAt - Date.now()) / 1000).toFixed(1) : null, close: tavern.closeUp, walking: me.c.walking, gesture: me.c.gestureNow, cue: document.querySelector('.stir3d-look .pour3d-cue').textContent, phase: document.querySelector('.stir3d-look').dataset.phase };
});
/** A batch in the middle of its cooking time. */
const cook = (left = 0.72) => page.evaluate(async ({ food, left }) => {
  const { api, tavern } = window.__ph3d;
  const s = api.state;
  const uid = s.items.find((i) => i.typeId === 'stove').uid;
  api.commit({ ...s, player: { ...s.player, seen: { ...s.player.seen, roasted_turnip: 1 } }, tavern: { ...s.tavern, brews: [], cooks: [{ stoveUid: uid, food, qty: 2, readyAt: Date.now() + left * window.__cookMs }] } });
  await tavern.store.refresh();
}, { food, left });
/** Holds until the spoon stands so, then lets go. */
const stir = async (to, sel = HOLD) => {
  await down(await mid(sel));
  await page.waitForFunction((to) => document.querySelector('.stir3d-look').dataset.phase === to, to, { polling: 'raf', timeout: 6000 });
  await wait(to === 'window' ? 60 : 30);
  await shot(`${to}-held`);
  await up();
};
const frames = (count) => page.evaluate((count) => new Promise((done) => { const g = []; let last = performance.now(); const f = (now) => { g.push(now - last); last = now; g.length < count ? requestAnimationFrame(f) : done(g.slice(2).sort((a, b) => a - b)); }; requestAnimationFrame(f); }), count);

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0${process.env.Q ?? ''}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  await page.evaluate((look) => {
    window.__cookMs = 60000;
    const { me } = window.__ph3d;
    if (look) me.c.setLook({ ...me.c.look, ...look });
  }, process.env.LOOK ? JSON.parse(process.env.LOOK) : null);
  if (process.env.COOKMS) await page.evaluate((ms) => { window.__cookMs = ms; }, Number(process.env.COOKMS));
  // Beside the range.
  await page.evaluate(async () => {
    const { api, me } = window.__ph3d;
    const i = api.state.items.find((x) => x.typeId === 'stove');
    const path = await api.walk({ x: i.x, y: i.y + 24 });
    if (path) me.follow(path, null, false);
  });
  await wait(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 });
  await cook();
  await page.locator('.stir3d').waitFor({ timeout: 8000 });
  await wait(400);
  await shot('room');
  if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // The press on the spoon in the room stirs at once; the view glides in under it.
  const gaps = frames(50);
  await down(await mid('.stir3d'));
  await wait(60);
  log('60 ms after the press', await state());
  for (let i = 0; i < 3; i++) { await wait(60); await shot('glide'); }
  await wait(250);
  await shot('stirring');
  await up();
  const g0 = await gaps;
  log('frame ms while the view glides: median, p95, worst', [g0[g0.length >> 1], g0[Math.floor(g0.length * 0.95)], g0.at(-1)].map((x) => +x.toFixed(1)));
  await wait(250);
  await shot('too-short');
  log('after a short one', await state());
  await wait(1300);
  await shot('waits');
  if (process.env.ONLY === 'look') throw new Error('only');
  // Too long: nothing lost, try again.
  await cook();
  await stir('over');
  await wait(250);
  await shot('too-long');
  log('after a long one', await state());
  await wait(1300);
  await cook();
  const before = await state();
  await stir('window');
  await wait(200);
  await shot('good');
  log('before', before, 'after a good one', await state());
  const t0 = Date.now();
  await page.waitForFunction(() => !window.__ph3d.tavern.closeUp, null, { timeout: 6000 });
  log('view goes back after ms', Date.now() - t0);
  await wait(600);
  await shot('back');
  log('room again', await state());
  // A press anywhere on the picture stirs too; the back button ends it.
  await cook();
  await wait(500);
  await tap(await mid('.stir3d'));
  await wait(1700);
  await down({ x: vw * 0.7, y: vh * 0.45 });
  await wait(500);
  log('held on the picture', await state());
  const g = await frames(60);
  log('frame ms median, p95, worst', [g[g.length >> 1], g[Math.floor(g.length * 0.95)], g.at(-1)].map((x) => +x.toFixed(1)), 'calls', await page.evaluate(() => window.__ph3d.stage.renderer.info.render.calls));
  await up();
  await wait(1400);
  await tap(await mid('.stir3d-look .pour3d-back'));
  await wait(600);
  log('back button', await state());
  await shot('after-back');
} catch (e) {
  log('STOP', String(e).slice(0, 300), await state().catch(() => null));
  await shot('stop');
} finally {
  log('errors', [...new Set(errors)].slice(0, 5));
  await browser.close();
}
