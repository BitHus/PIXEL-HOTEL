// THE BREW ROW (27 Dec), played with real touches (or the mouse from 1000 px wide): barrel > drink > it brews > barrel > bag.
// node e2e/tools/brew-row-27dec.mjs <port> <outdir>   (VP=WxH, OLD=1: only a picture of the old panel, on the server of an older tree)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4977', out = 'tools/out/brew-row'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const cdp = await page.context().newCDPSession(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${process.env.OLD ? 'old' : 'new'}-${vw}-${String(++n).padStart(2, '0')}-${name}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const down = (p) => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y).then(() => page.mouse.down());
const up = () => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up();
const tap = async (p, ms = 40) => { await down(p); await wait(ms); await up(); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const S = '.brew-row:not([hidden])';
const item = (id) => `${S} .br-item[data-id="${id}"]`;
const line = () => page.locator(`${S} .sb-line`).innerText();
const state = () => page.evaluate(() => { const { api, panels } = window.__ph3d; const m = api.state.player.materials; return { brews: api.state.tavern.brews.map((b) => b.drink), bag: Object.fromEntries(Object.entries(m).filter(([, v]) => v)), open: panels.open }; });
const toast = () => page.evaluate(() => [...document.querySelectorAll('.toast')].filter((t) => t.checkVisibility({ visibilityProperty: true })).map((t) => t.innerText).join(' | '));
const barrel = () => page.evaluate(() => {
  const { view, rig, api } = window.__ph3d;
  const m = view.model(api.state.items.find((i) => i.typeId === 'brewing_barrel').uid);
  return rig.toScreen(m.localToWorld(m.position.clone().set(0, 0.6, 0)));
});

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0${process.env.BOOK ? '&recipes=1' : ''}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  await page.evaluate(async () => {
    const { api, tavern: t, me } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, materials: { turnip: 4, potato: 2, carrot: 1, beet: 1, barley: 2 } }, tavern: { ...s.tavern, brews: [], guests: [] } });
    await t.store.refresh();
    const it = s.items.find((i) => i.typeId === 'brewing_barrel');
    for (const [dx, dy] of [[0, 40], [30, 40], [-30, 40], [0, 70], [50, 0], [-50, 0]]) { const path = await api.walk({ x: it.x + dx, y: it.y + dy }); if (path?.length) { me.follow(path); break; } }
  });
  await wait(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 });
  await wait(1200);
  await shot('before');
  await tap(await barrel());
  if (process.env.OLD) {
    await page.waitForSelector('.brewing-panel:not([hidden])', { timeout: 15000 });
    await wait(900);
    await shot('open');
  } else {
    await page.waitForSelector(S, { timeout: 15000 });
    await wait(500);
    log('open', await line(), await page.locator(`${S} .br-item`).evaluateAll((b) => b.map((x) => `${x.dataset.id}:${x.classList.contains('can')}`)));
    log('sheet', await page.locator(`${S} .sb-sheet`).boundingBox(), 'small', await page.evaluate(() => [...document.querySelectorAll('.brew-row:not([hidden]) button')].map((b) => { const r = b.getBoundingClientRect(); return [b.className, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w < 44 || h < 44)));
    await shot('open');
    const grey = await page.locator(`${S} .br-item.cant`).first().getAttribute('data-id');
    if (!touch) await page.locator(item(grey)).scrollIntoViewIfNeeded();
    await page.evaluate((id) => document.querySelector(`.brew-row .br-item[data-id="${id}"]`).scrollIntoView({ inline: 'center' }), grey);
    await wait(200);
    await tap(await mid(item(grey)));
    await wait(200);
    log('grey', grey, await line(), await state());
    await shot('grey');
    await down(await mid(item(grey)));
    await wait(600);
    await up();
    await wait(150);
    log('hold', await page.locator('.br-card').innerText(), (await state()).brews);
    await shot('hold');
    if (touch) {
      const p = await mid(item(grey));
      const left = () => page.evaluate(() => Math.round(document.querySelector('.brew-row .br-row').scrollLeft));
      const was = await left();
      await down({ x: 300, y: p.y });
      for (let x = 290; x > 60; x -= 23) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: p.y }] }); await wait(16); }
      await up();
      await wait(500);
      log('swipe', was, await left(), (await state()).brews);
      await shot('swiped');
    } else {
      await page.mouse.wheel(0, 300);
      await wait(200);
      log('wheel', await page.evaluate(() => document.querySelector('.brew-row .br-row').scrollLeft));
    }
    await page.evaluate(() => { document.querySelector('.brew-row .br-row').scrollLeft = 0; });
    await wait(200);
    await tap(await mid(item('root_ale')));
    await wait(130);
    await shot('fly');
    await page.waitForSelector(S, { state: 'hidden', timeout: 5000 });
    await wait(250);
    log('brews', await state(), await toast());
    await shot('brewing');
    await wait(1500);
    await tap(await barrel());
    await wait(900);
    log('busy', (await state()).open, await toast());
    await shot('busy');
    await page.evaluate(async () => { const { api, tavern: t } = window.__ph3d; const s = api.state; api.commit({ ...s, tavern: { ...s.tavern, brews: s.tavern.brews.map((b) => ({ ...b, readyAt: Date.now() - 1000 })) } }); await t.store.refresh(); });
    await wait(1200);
    await shot('ready');
    await tap(await barrel());
    await wait(900);
    log('collected', await state(), await toast());
    await shot('collected');
    await page.evaluate(async () => { const { api, tavern: t } = window.__ph3d; const s = api.state; api.commit({ ...s, player: { ...s.player, materials: { ...s.player.materials, carrot: 6 } } }); await t.store.refresh(); });
    await wait(3500);
    await tap(await barrel());
    await page.waitForSelector(S, { timeout: 8000 });
    await wait(400);
    log('again, last first', await page.locator(`${S} .br-item`).evaluateAll((b) => b.slice(0, 4).map((x) => x.dataset.id)));
    await shot('again');
    // Two quick taps brew once.
    const p = await mid(item('carrot_cider'));
    await tap(p, 30); await wait(60); await tap(p, 30);
    await wait(900);
    log('double tap', await state());
    await page.evaluate(async () => { const { api, tavern: t } = window.__ph3d; const s = api.state; api.commit({ ...s, player: { ...s.player, materials: {} }, tavern: { ...s.tavern, brews: [] } }); await t.store.refresh(); });
    await wait(3000);
    await tap(await barrel());
    await page.waitForSelector(S, { timeout: 8000 });
    await wait(400);
    log('empty bag', await line());
    const book = page.locator(`${S} .recipe-book-btn`);
    if (await book.count()) { await tap(await mid(`${S} .recipe-book-btn`)); await wait(600); log('book', (await state()).open); await shot('book'); }
    await page.keyboard.press('Escape');
    await wait(400);
    log('closed', (await state()).open);
  }
} catch (e) { await shot('FAIL'); log('FAIL', String(e)); }
log('errors', errors);
await browser.close();
