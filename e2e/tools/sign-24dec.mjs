// The OPEN / CLOSED plate: open, turning, closed, held, ringing, and the top bar's widest texts. node e2e/tools/sign-24dec.mjs <port> <outdir>  (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5931', out = 'tools/out/sign'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const clip = { x: Math.max(0, vw - 360), y: 0, width: 360, height: 120 };
const shot = async (n, full) => page.screenshot({ path: `${out}/${n}-${vw}.png`, ...(full ? {} : { clip }) });
const toast = () => page.evaluate(() => [...document.querySelectorAll('.toast')].filter((e) => e.checkVisibility()).map((e) => e.textContent));
try {
  await page.goto(`http://${process.env.HOST ?? 'localhost'}:${port}/three.html?notitle&e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  await shot('open'); await shot('full', true);
  const b = await page.locator('.hud3d-sign').boundingBox();
  const [x, y] = [b.x + b.width / 2, b.y + 20];
  const state = () => page.evaluate(() => ({ open: window.__ph3d.api.state.shop?.open ?? window.__ph3d.tavern.store.view.open, word: document.querySelector('.hang-word')?.textContent }));
  if (process.env.OLD) { await page.mouse.click(x, y); await page.waitForTimeout(1200); await shot('closed'); } else {
    // Slow the turn down to photograph it on its edge.
    await page.addStyleTag({ content: '.slow .hang-face{animation-play-state:paused !important;animation-delay:-0.145s !important}' });
    await page.evaluate(() => document.getElementById('ui').classList.add('slow'));
    await page.mouse.click(x, y); await page.waitForTimeout(60); await shot('flip');
    await page.evaluate(() => document.getElementById('ui').classList.remove('slow'));
    await page.waitForTimeout(1200); await shot('closed'); console.log('after tap', await state(), await toast());
    // Holding a closed sign only tells.
    await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
    console.log('held closed', await state(), await toast());
    await page.mouse.click(x, y); await page.waitForTimeout(1200); console.log('opened', await state(), await toast());
    // Held open: refused or rung, the tavern stays open.
    await page.evaluate(() => { const { api } = window.__ph3d, s = api.state; api.commit({ ...s, player: { ...s.player, staged: false, level: 30, renown: 5000, wallet: { ...s.player.wallet, gems: 123456 } } }); });
    await page.mouse.down(); await page.waitForTimeout(420); await shot('hold'); await page.waitForTimeout(170); await shot('ring'); await page.mouse.up();
    console.log('held open', await state(), await toast(), await page.evaluate(() => document.querySelector('.hang-board').className));
    await page.evaluate(() => { const c = document.querySelector('.hang-board').classList; c.remove('ring'); void document.body.offsetWidth; c.add('ring'); });
    await page.waitForTimeout(150); await shot('ring');
    // The same hold when the bell is granted: the plate shakes.
    await page.evaluate(() => { document.querySelector('.hang-board').classList.remove('ring'); window.__ph3d.api.ringBell = async () => ({ ok: true }); });
    await page.waitForTimeout(300); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
    console.log('rung', await state(), await page.evaluate(() => [document.querySelector('.hang-board').className, document.querySelector('.hud3d-sign').className]));
    await page.waitForTimeout(1600); console.log('after', await page.evaluate(() => document.querySelector('.hang-board').className));
    await page.evaluate(() => { const n = document.querySelector('.hud3d-night'); n.hidden = false; n.firstChild.textContent = '5:59'; }); await shot('night');
    await page.evaluate(() => { const r = document.querySelector('.hud3d-rush'); r.hidden = false; r.textContent = 'Serve 3/8 1:10'; }); await shot('rush');
    await page.evaluate(() => { document.querySelector('.hud3d-night').hidden = true; });
    await page.evaluate(() => { document.querySelector('.hud3d-gems .hud3d-pill-n').textContent = '123,456'; document.querySelector('.hud3d-lv').textContent = 'Lv 30'; });
    await page.waitForTimeout(1500); await shot('wide');
  }
  console.log('boxes', JSON.stringify(await page.evaluate(() => ['.hud3d-info', '.hud3d-lv', '.hud3d-sign', '.hang-board', '.hud3d-gems', '.gm3d-btn', '.g2'].map((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [q, ...[r.left, r.top, r.right, r.bottom].map(Math.round)]; }))));
} finally {
  console.log('errors', JSON.stringify(errors));
  await browser.close();
}
