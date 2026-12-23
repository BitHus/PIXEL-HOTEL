// THE WAYS IN AND OUT OF YOUR LAND (23 Dec, no little houses): taps the mine mouth, the crypt steps and the garden gate on a phone screen.
// Each must walk there and ask / leave; 'not now' keeps you on the land and a second tap asks again; a build over the openings (new land)
// takes them away, breaking it brings them back.
// Usage: node e2e/tools/waydown.mjs <port> <outdir> [gen 1|2]   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const [port = '5488', out = '.', genText = '1'] = process.argv.slice(2);
const gen = Number(genText);
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} [gen ${gen}] ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('pb_realm_arrival', '{"seen":true,"day":-1}');
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && !/websocket|Vite/i.test(m.text()) && errors.push(m.text()));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&notitle&hour=12&weather=clear`);
const name = page.getByLabel('Display name');
await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await name.count()) {
  await name.fill('Robin');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click(); await wait(900); }
}
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await wait(2000);
await page.evaluate(async (gen) => {
  const a = window.__ph3d.api;
  const s = a.state;
  const m = await import('/@id/@pixel-hotel/shared');
  window.__m = m;
  let realm = m.newRealm(23757, undefined, gen);
  const g = m.decodeRealm(realm);
  const p = m.tavernPlot(g).shaft;
  if (gen === 2) realm = { ...realm, spawn: { x: p.x0 + 2, y: m.topSolid(g, p.x0 + 2, p.z0 + 4) + 1, z: p.z0 + 4 } };
  a.commit({ ...s, player: { ...s.player, level: 5 }, realm });
}, gen);
const land = async () => {
  await page.waitForFunction(() => !window.__ph3d.places.switching, null, { timeout: 30000 }); // the push-through of the way back may still run
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForFunction(() => window.__ph3d.realm.active && window.__shaft?.plan, null, { timeout: 30000 });
  await wait(2500);
};
await land();
const plan = await page.evaluate(() => window.__shaft.plan);
/** Taps the middle of a way's box number `i` on screen. */
const tapWay = async (i, ms = 5000) => {
  const p = await page.evaluate((i) => {
    const b = window.__shaft.picks[i].box;
    const v = b.min.clone().add(b.max).multiplyScalar(0.5).project(window.__ph3d.realm.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }, i);
  await page.touchscreen.tap(p.x, p.y);
  await wait(ms);
};
const walk = async (c, ms = 4000) => {
  const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y - 1, c.z, [0, 1, 0]), c);
  await page.touchscreen.tap(p.x, p.y);
  await wait(ms);
};
const card = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => b.textContent.trim()).filter(Boolean).join(' | '));
const texts = () => page.evaluate(() => document.querySelector('#ui')?.innerText.replace(/\s+/g, ' ') ?? '');
const near = (c) => page.evaluate((c) => { const f = window.__ph3d.realm.e2e.feet; return Math.hypot(f.x - c.x - 0.5, f.z - c.z - 0.5) < 0.95; }, c);
const cancel = async () => {
  for (const t of ['Cancel', 'Not now', 'Stay', 'Back']) {
    const l = page.getByRole('button', { name: t, exact: true });
    if (await l.count()) { await l.first().click(); await wait(700); return true; }
  }
  return false;
};
// In front of both, then the crypt by a tap on its steps.
await walk({ x: plan.crypt.x, y: plan.crypt.y, z: plan.crypt.z + 2 });
await page.screenshot({ path: `${out}/way-${gen}-front.png` });
await tapWay(3);
if (!(await near(plan.crypt))) console.log('feet', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.feet)), JSON.stringify(plan.crypt));
check('a tap on the steps walks to them', await near(plan.crypt));
check('the crypt asks', /crypt/i.test(await texts()), (await card()).slice(0, 160));
await page.screenshot({ path: `${out}/way-${gen}-crypt-ask.png` });
check('not now keeps the land', (await cancel()) && (await page.evaluate(() => window.__ph3d.realm.active && !window.__ph3d.crypt.active)));
const before = await card();
await tapWay(3, 2500);
check('a second tap on the spot asks again', (await card()) !== before);
await cancel();
if (gen === 2) {
  const over = await page.evaluate(async () => {
    const g = window.__ph3d.realm.e2e.grid;
    const c = window.__shaft.plan.holes[4];
    const y = window.__m.topSolid(g, c.x, c.z) + 1;
    const pause = () => new Promise((r) => setTimeout(r, 900));
    window.__m.setCell(g, c.x, y, c.z, window.__m.kindIndex(g, 'stone'));
    await pause();
    const gone = window.__shaft.plan === null;
    window.__m.setCell(g, c.x, y, c.z, 0);
    await pause();
    return gone && window.__shaft.plan !== null;
  });
  check('a build over the openings wins, without it they are back', over);
}
// The way back: the garden gate on an older land, the Tavern button on a new one.
if (gen === 1) {
  const p = await page.evaluate(() => { const c = window.__ph3d.realm.e2e.portal; return window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]); });
  await page.touchscreen.tap(p.x, p.y);
} else await page.getByRole('button', { name: 'Tavern', exact: true }).click();
await wait(4000);
check('the way back leads to the tavern', await page.evaluate(() => !window.__ph3d.realm.active && window.__ph3d.view.room.kind === 'shop'));
await land();
// The mine: the first time it hands you the pickaxe, then the lift question.
await tapWay(0);
check('a tap on the mine mouth walks to it', await near(plan.mine));
check('the mine asks', /mine|pickaxe/i.test(await texts()), (await card()).slice(0, 160));
await page.screenshot({ path: `${out}/way-${gen}-mine-ask.png` });
for (const sel of ['.confirm-take, button:has-text("Take it")', '.mine-lift-btn[data-depth="1"]', '.confirm-yes']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await wait(1200);
}
await wait(3500);
check('the mine starts, the land is left', await page.evaluate(() => window.__ph3d.mine.active && !window.__ph3d.realm.active));
console.log(failed ? `${failed} FAILED` : 'all ok', errors.slice(0, 4).join(' | ').slice(0, 600));
check('no page errors', errors.length === 0);
await browser.close();
process.exit(failed ? 1 : 0);
