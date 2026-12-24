// YOUR OWN DOLL AT THE TAP (owner 24 Dec): the tap screen in the real game with an outfit of choice: waiting, pouring, just let go; plus a film strip.
// node e2e/tools/tap-doll-24dec.mjs <port> <outdir> <name> '{"hat":"straw_hat"}'   (VP=WxH, SLOW=4 = slower processor)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5391', out = 'tools/out/tap-doll', name = 'plain', outfit = '{}'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const report = {};
const shot = (n) => page.screenshot({ path: `${out}/${name}-${n}-${vw}.png` });
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.evaluate((o) => {
    const { api, me } = window.__ph3d;
    const s = api.state;
    const tap = s.items.find((i) => i.typeId === 'tap_stand');
    const look = { ...s.look, ...o };
    api.commit({ ...s, look, tavern: { ...s.tavern, taps: [{ standUid: tap.uid, slot: 0, drink: 'root_ale', mugs: 6 }] } });
    me.setLook(look);
  }, JSON.parse(outfit));
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' && g.order), null, { timeout: 100000 });
  await page.waitForTimeout(600);
  await page.locator('.orders-chip:visible').first().click();
  await page.waitForSelector('.pour3d-view:not([hidden])', { timeout: 30000 });
  await page.waitForTimeout(1200);
  if (process.env.SLOW) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
  const pace = () => page.evaluate(async () => {
    const ms = [];
    let last = performance.now();
    for (let i = 0; i < 60; i++) ms.push(await new Promise((r) => requestAnimationFrame(() => { const n = performance.now(); r(n - last); last = n; })));
    ms.sort((a, b) => a - b);
    return `frame ms: median ${ms[30].toFixed(1)}, worst ${ms[59].toFixed(1)}`;
  });
  report.pace = await pace();
  const said = () => page.evaluate(() => [...document.querySelectorAll('.pour3d-cue:not([hidden]), .orders-strip')].filter((n) => n.offsetParent !== null).map((n) => n.innerText));
  report.idle = await said();
  await shot('idle');
  await page.mouse.move(vw / 2, vh * 0.6);
  await page.mouse.down();
  await page.waitForTimeout(Number(process.env.HOLD ?? 650));
  report.hold = await said();
  await shot('hold');
  if (process.env.HOLD) await shot('held');
  await page.mouse.up();
  await page.waitForTimeout(250);
  await shot('result');
  // The drawing itself through the release (30 pictures a second, no screenshot in between).
  report.after = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 6; i++) {
      out.push([document.querySelector('.pour3d-view')?.hidden, document.querySelector('.pour3d-grade')?.hidden, document.querySelector('.pour3d')?.dataset.result ?? '']);
      await new Promise((r) => setTimeout(r, 120));
    }
    return out;
  });
} catch (e) {
  report.fail = String(e);
  await shot('fail');
}
console.log(JSON.stringify({ ...report, errors }, null, 1));
await browser.close();
