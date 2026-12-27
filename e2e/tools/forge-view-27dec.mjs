// THE FORGE OVER THE SHOULDER (27 Dec), played with real touches (or the mouse from 1000 px wide).
// node e2e/tools/forge-view-27dec.mjs <port> <outdir>   (VP=WxH, HOUR=0..23, LOOK=json of the doll's clothes, SLOW=1: processor 4x slower, ONLY=look, CALM=1, OLD=1: the version before, TURN=1: round the smithy on the square, DPR=2)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5077', out = 'tools/out/forge-view'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: Number(process.env.DPR ?? 1), reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' })).newPage();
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
const move = (p) => (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y));
const up = () => (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up());
const wait = (ms) => page.waitForTimeout(ms);
const tap = async (p, ms = 40) => { await down(p); await wait(ms); await up(); };
const S = '.station-bag:not([hidden])';
const mid = async (sel) => { const b = await page.locator(`${S} ${sel}`).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const ore = (id) => mid(`.sb-item[data-id="${id}"]`);
const state = () => page.evaluate(() => { const { api, panels, me } = window.__ph3d; const m = api.state.player.materials; return { bag: Object.fromEntries(Object.entries(m).filter(([k]) => /ore|bar$/.test(k))), gems: api.state.player.wallet.gems, open: panels.open, held: me.c.held, gesture: me.c.gestureNow, line: document.querySelector('.station-bag:not([hidden]) .sb-line')?.textContent ?? null, slots: [...document.querySelectorAll('.station-bag:not([hidden]) .sb-cell')].map((x) => x.textContent) }; });
const frames = (count) => page.evaluate((count) => new Promise((done) => { const g = []; let last = performance.now(); const f = (now) => { g.push(now - last); last = now; g.length < count ? requestAnimationFrame(f) : done(g.slice(2).sort((a, b) => a - b)); }; requestAnimationFrame(f); }), count);
const three = (g) => [g[g.length >> 1], g[Math.floor(g.length * 0.95)], g.at(-1)].map((x) => +x.toFixed(1));
/** What the canvas shows, every `step`th frame (a screenshot is too slow for a blow of 0.4 s): one strip. */
const film = async (name, count = 12, step = 3) => {
  const url = await page.evaluate(([count, step]) => new Promise((done) => {
    const src = window.__ph3d.stage.renderer.domElement;
    const w = 240, h = Math.round((w * src.clientHeight * 0.76) / src.clientWidth), row = 6;
    const o = Object.assign(document.createElement('canvas'), { width: w * row, height: h * Math.ceil(count / row) });
    const g = o.getContext('2d');
    let i = 0;
    const f = () => {
      if (i % step === 0) { const k = i / step; g.drawImage(src, 0, 0, src.width, src.height * 0.76, (k % row) * w, Math.floor(k / row) * h, w, h); }
      if (++i < count * step) requestAnimationFrame(f); else done(o.toDataURL('image/png'));
    };
    requestAnimationFrame(f);
  }), [count, step]);
  writeFileSync(`${out}/film-${name}-${vw}.png`, Buffer.from(url.split(',')[1], 'base64'));
};

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&square=1&hour=${process.env.HOUR ?? 12}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  await page.evaluate(async (look) => {
    const { api, tavern, me } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, materials: { copper_ore: 17, iron_ore: 7, dirt: 12, copper_bar: 1, silver_ore: 2 }, wallet: { ...s.player.wallet, gems: 60 } } });
    await tavern.store.refresh();
    if (look) me.c.setLook({ ...me.c.look, ...look });
  }, process.env.LOOK ? JSON.parse(process.env.LOOK) : null);
  await page.evaluate(() => dispatchEvent(new CustomEvent('pb-square-go')));
  await page.waitForFunction(() => window.__ph3d.places.square()?.inSquare, null, { timeout: 30000 });
  await wait(3000);
  const root = process.cwd().replaceAll('\\', '/');
  await page.evaluate(async (root) => { const sh = await import(`/@fs/${root}/shared/src/square.ts`); window.__anvil = sh.getStall('square_anvil').cell; const { api, me } = window.__ph3d; me.follow(await api.walk(sh.stallFront('square_anvil'))); }, process.env.ROOT ?? root);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
  await wait(1200);
  await shot('square');
  if (process.env.TURN) { // all round the smithy on the square (C held = a turn)
    for (let i = 1; i < 6; i++) { await page.keyboard.down('c'); await wait(620); await page.keyboard.up('c'); await wait(800); log('yaw', await page.evaluate(() => +((window.__ph3d.rig.yaw * 180) / Math.PI).toFixed(0))); await shot(`turn${i}`); }
    throw new Error('only');
  }
  const spot = () => page.evaluate(() => { const { rig } = window.__ph3d; const V = rig.camera.position.constructor; return rig.toScreen(new V(window.__anvil.c + 2.36, 0.75, window.__anvil.r + 1.9)); });
  if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const gaps = frames(110);
  await tap(await spot());
  await page.waitForSelector(S, { timeout: 9000 });
  for (let i = 0; i < 4; i++) { await wait(70); await shot('glide'); }
  log('frame ms while the view glides: median, p95, worst', three(await gaps));
  await wait(1200);
  await shot('open');
  log('open', await state());
  log('small buttons', await page.evaluate(() => [...document.querySelectorAll('.station-bag:not([hidden]) button')].map((b) => { const r = b.getBoundingClientRect(); return [b.className, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w < 44 || h < 44)));
  if (process.env.OLD) { await tap(await ore('copper_ore')); await wait(180); await shot('old-blow'); throw new Error('only'); }
  await tap(await ore('copper_ore'));
  // The fists are on the hammer and the tongs all the way through the blows (cells off, worst of a second).
  const off = page.evaluate(() => new Promise((done) => { let [a, b, i] = [0, 0, 0]; const f = () => { const [x, y] = window.__ph3d.forge.off; a = Math.max(a, x); b = Math.max(b, y); ++i < 60 ? requestAnimationFrame(f) : done([a, b].map((v) => +v.toFixed(3))); }; f(); }));
  await film('one-bar', 18, 3);
  log('fists off the work', await off);
  log('one tap', await state());
  await shot('one-bar');
  if (process.env.ONLY === 'look') throw new Error('only');
  // Carried: the ore into its slot.
  const [a, b] = [await ore('iron_ore'), await mid('.sb-slot[data-slot="0"]')];
  await down(a);
  await wait(30);
  for (let i = 1; i <= 8; i++) { await move({ x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }); await wait(16); }
  await shot('carry');
  await up();
  await wait(350);
  await shot('iron');
  await wait(900);
  log('dragged iron', await state());
  await tap(await ore('silver_ore'));
  await wait(200);
  log('too little silver', (await state()).line);
  await shot('refused');
  await wait(3000);
  await shot('cold');
  const c = await ore('copper_ore');
  for (let i = 0; i < 3; i++) { await tap(c, 30); await wait(60); }
  const g = await frames(60);
  log('three quick', await state(), 'frame ms', three(g), 'calls', await page.evaluate(() => window.__ph3d.stage.renderer.info.render.calls));
  await wait(3000);
  await shot('quiet');
  await tap(await mid('.panel-close'));
  await wait(120);
  await shot('leaving');
  await wait(700);
  await shot('back');
  log('closed', await state(), 'hud', await page.evaluate(() => document.querySelector('#ui').className));
  // Again, and off by walking.
  await tap(await spot());
  await page.waitForSelector(S, { timeout: 9000 });
  await wait(900);
  await page.keyboard.down('s'); await wait(500); await page.keyboard.up('s'); await wait(600);
  log('walked off', await state());
  await shot('walked');
} catch (e) {
  if (String(e).includes('only')) log('done');
  else { log('STOP', String(e).slice(0, 400), await state().catch(() => null)); await shot('stop'); }
} finally {
  log('errors', [...new Set(errors)].slice(0, 5));
  await browser.close();
}
