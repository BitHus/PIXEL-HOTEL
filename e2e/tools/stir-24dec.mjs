// STIR THE PAN close by (24 Dec): holds the spoon button and takes a picture early, in the green and after letting go.
// node e2e/tools/stir-24dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5417', out = 'tools/out/stir'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/stir-${n}-${vw}.png` });
try {
  await page.goto(`http://${process.env.HOST ?? '127.0.0.1'}:${port}/three.html?e2e&stage=0${process.env.Q ?? ''}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const cook = (food) => page.evaluate(async (food) => {
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    const uid = s.items.find((i) => i.typeId === 'stove').uid;
    api.commit({ ...s, player: { ...s.player, seen: { ...s.player.seen, roasted_turnip: 1 } }, tavern: { ...s.tavern, brews: [], cooks: [{ stoveUid: uid, food, qty: 2, readyAt: Date.now() + 1 }] } });
    await tavern.store.refresh();
    return uid;
  }, food);
  const uid = await cook('carrot_soup');
  await page.evaluate((u) => window.__ph3d.tavern.panels.openCooking(u), uid);
  await page.evaluate(() => window.__ph3d.tavern.panels.panels.close());
  // Beside the stove.
  await page.evaluate(async (u) => {
    const { api, me } = window.__ph3d;
    const i = api.state.items.find((x) => x.uid === u);
    const path = await api.walk({ x: i.x, y: i.y + 16 });
    if (path) me.follow(path, null, false);
  }, uid);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
  // The middle of its cooking time: the pan may be stirred.
  await page.evaluate(async (u) => {
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    const { cookMs, getFoodType } = await import('/@fs/' + 'C:/Users/ajren/pb-agent-tapfish/shared/src/index.ts');
    api.commit({ ...s, tavern: { ...s.tavern, cooks: [{ stoveUid: u, food: 'carrot_soup', qty: 2, readyAt: Date.now() + cookMs(getFoodType('carrot_soup')) * 0.65 }] } });
    await tavern.store.refresh();
  }, uid);
  const button = page.locator('.stir3d');
  await button.waitFor({ timeout: 8000 }).catch(() => {});
  const seen = async () => (await button.isVisible()) && button.boundingBox();
  let b = await seen();
  if (!b) throw new Error('no spoon button');
  await shot('0-button');
  const hold = async (ms, n) => {
    await page.waitForTimeout(400);
    b = (await seen()) || b;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(350);
    if (!(await page.locator('.stir3d.holding').count())) { await page.mouse.up(); await page.waitForTimeout(3500); b = (await seen()) || b; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(350); }
    if (n === 'long') await shot('1-early');
    await page.waitForFunction((ms) => window.__t0 ? performance.now() - window.__t0 > ms : ((window.__t0 = performance.now()), false), ms - 350, { polling: 'raf' });
    await page.evaluate(() => { window.__t0 = 0; });
    await page.mouse.up();
    await page.waitForTimeout(250);
    await shot(`2-${n}`);
    await page.waitForTimeout(1600);
    console.log(n, 'picture gone', await page.evaluate(() => document.querySelector('.stir3d-view').hidden));
  };
  await hold(1700, 'long');
  await hold(1180, 'good');
  await shot('3-after');
} catch (e) { console.log(String(e)); await shot('fail'); }
console.log('errors', JSON.stringify(errors));
await browser.close();
