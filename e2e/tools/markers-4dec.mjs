// WORLD MARKS (4 Dec): headless shots of the real 3D tavern at phone size. node e2e/tools/markers-4dec.mjs <tag> (vite dev on :5199; GUIDE=cook|none, REDUCED=1).
// Shots: 1-busy (barrel + stove rings, low tap dot), 2-ready (stove tick), 3-near (after a tap on the taps), 5-far.
import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'after';
const OUT = 'docs/art-sheets';
const b = await chromium.launch({ executablePath: process.env.PW_EXE || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
const log = [];
page.on('console', (m) => m.type() === 'error' && log.push(m.text().slice(0, 200)));
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
const shot = (n) => page.screenshot({ path: `${OUT}/markers-4dec-${tag}-${n}.png`, scale: 'css' });
await page.goto('http://localhost:5199/three.html?e2e&square=0' + (process.env.Q ?? ''));
await page.waitForTimeout(5000);
const nm = page.locator('input[type="text"], input:not([type])').first();
for (let i = 0; i < 2 && !(await nm.count()); i++) {
  const t = page.locator('button:visible').filter({ hasText: /new|start|play/i }).first();
  if (await t.count()) await t.tap();
  await page.waitForTimeout(1200);
}
if (await nm.count()) await nm.fill('Tess');
for (const t of ['Next: your room', 'Open my tavern']) {
  const l = page.locator(`button:has-text("${t}")`).first();
  if (await l.count()) await l.tap();
  await page.waitForTimeout(1000);
}
await page.waitForTimeout(7000);
const th = page.locator('button:visible:has-text("Thanks")').first();
if (await th.count()) await th.tap();
await page.waitForTimeout(1500);
// Guide to the stove step, then the stations: a brew and a cook running, the tap low.
const guideAt = process.env.GUIDE ?? 'cook';
await page.evaluate((at) => {
  const order = ['walk', 'land_walk', 'punch', 'pickup_place', 'first_seed', 'plant_dirt', 'harvest_land', 'stone_seed', 'splice_first', 'pour', 'brew', 'cook', 'prices'];
  const k = Object.keys(localStorage).find((x) => /guide.?v2/i.test(x));
  if (k && at !== 'none') localStorage.setItem(k, JSON.stringify({ active: true, legacyDone: false, done: order.slice(0, order.indexOf(at)), skipped: [], bonus: [] }));
  else if (k) localStorage.setItem(k, JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  return k;
}, guideAt).then((k) => console.log('guide key', k));
await page.reload();
await page.waitForTimeout(9000);
for (const t of ['Thanks', 'Continue', 'Play']) {
  const l = page.locator(`button:visible:has-text("${t}")`).first();
  if (await l.count()) await l.tap().catch(() => {});
}
await page.waitForTimeout(1500);

const marks = () => page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return `${e.className} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} ${e.getAttribute('aria-label') ?? ''}`; };
  return { marks: [...document.querySelectorAll('.wm, .wm-edge')].filter((e) => e.offsetParent !== null).map(r), hud: ['.hud3d-top', '.hud3d-col', '.rot3d-compass'].map((q) => r(document.querySelector(q))) };
});
// Stand in front of the bar so the barrel, the taps and the stove are all in view (like the owner's phone shot), zoomed in.
const walkBy = (type, dx, dy) => page.evaluate(async ([type, dx, dy]) => {
  const g = window.__ph3d;
  const it = g.view.items.find((i) => i.typeId === type);
  const path = await g.api.walk({ x: it.x + dx, y: it.y + dy });
  if (path) g.me.follow(path, null, false);
  return path ? path.length : null;
}, [type, dx, dy]);
// The software renderer is slow and the walk runs per frame: wait until the drawn avatar stands still.
const arrive = async () => {
  let last = '';
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(1500);
    const at = await page.evaluate(() => { const p = window.__ph3d.me.pos; return `${Math.round(p.x)},${Math.round(p.y)}`; });
    if (at === last) return console.log('stands at', at);
    last = at;
  }
};
{
  const [dx, dy] = (process.env.STAND ?? '-80,-16').split(',').map(Number);
  console.log('walk', await walkBy('stove', dx, dy));
}
await arrive();
await page.evaluate(() => window.__ph3d.rig.zoomBy(Number(new URLSearchParams(location.search).get('z') ?? 1.3)));
await page.waitForTimeout(4500);
const info = await page.evaluate(async () => {
  const g = window.__ph3d;
  const items = g.view.items;
  const uid = (t) => items.find((i) => i.typeId === t)?.uid;
  const out = { barrel: uid('brewing_barrel'), stove: uid('stove'), tap: uid('tap_stand') };
  await g.api.ensureTutorialBrewSupplies();
  out.brew = await g.api.startBrew(out.barrel, 'root_ale');
  await g.api.ensureTutorialCookSupplies();
  out.cook = await g.api.startCook(out.stove, 'roasted_turnip', 1);
  const tv = await g.api.getTavern();
  const t0 = tv.taps.find((t) => t.standUid === out.tap);
  if (t0 && t0.mugs > 2) out.unload = await g.api.unloadTap(out.tap, t0.slot, t0.mugs - 2);
  const t2 = await g.api.getTavern();
  out.cookLeftMs = t2.cooks[0] ? t2.cooks[0].readyAt - Date.now() : null;
  out.brewLeftMs = t2.brews[0] ? t2.brews[0].readyAt - Date.now() : null;
  return out;
});
console.log(JSON.stringify(info));
await page.waitForTimeout(Math.max(1500, Math.min(20000, (info.cookLeftMs ?? 3000) * 0.45)));
await shot('1-busy');
console.log('busy', JSON.stringify(await marks()));
if (process.env.QUICK) { await b.close(); process.exit(0); }
await page.waitForTimeout(Math.max(2000, Math.min(60000, (info.cookLeftMs ?? 3000) * 0.6 + 600)));
await shot('2-ready-pulse');
await page.waitForTimeout(1800);
await shot('2-ready');
console.log('ready', JSON.stringify(await marks()));
// At the taps: the count shows while the avatar stands there.
console.log('walk taps', await walkBy('tap_stand', 0, -40));
await arrive();
await shot('3-near');
console.log('near', JSON.stringify(await marks()));
// TOUCH BOX: a tap 14 px above the tick's centre (outside the 20 px badge, inside its 44 px box) must collect the dish.
{
  const at = await page.evaluate(() => { const b = document.querySelector('.wm-tick')?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 - 14 } : null; });
  const before = await page.evaluate(() => window.__ph3d.tavern.store.view.cooks.length);
  if (at) await page.touchscreen.tap(at.x, at.y);
  await arrive();
  await page.waitForTimeout(1500);
  console.log('touch box tap', JSON.stringify(at), 'cooks', before, '->', await page.evaluate(() => window.__ph3d.tavern.store.view.cooks.length));
}
await page.evaluate(() => window.__ph3d.rig.zoomBy(1 / 1.3));
await page.waitForTimeout(1500);
await shot('5-far');
console.log(log.join('\n'));
await b.close();
