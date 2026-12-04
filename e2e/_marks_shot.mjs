// WORLD MARKS (4 Dec): headless shots of the real 3D tavern at phone size. node e2e/_marks_shot.mjs <tag> (vite dev on :5199).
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
const info = await page.evaluate(async (ready) => {
  const g = window.__ph3d;
  if (!g) return 'no __ph3d';
  const items = g.view.items;
  const uid = (t) => items.find((i) => i.typeId === t)?.uid;
  const out = { barrel: uid('brewing_barrel'), stove: uid('stove'), tap: uid('tap_stand') };
  await g.api.ensureTutorialBrewSupplies();
  out.brew = await g.api.startBrew(out.barrel, 'root_ale');
  await g.api.ensureTutorialCookSupplies();
  out.cook = await g.api.startCook(out.stove, 'roasted_turnip', 1);
  const tv = await g.api.getTavern();
  out.taps = tv.taps;
  const t0 = tv.taps.find((t) => t.standUid === out.tap);
  if (t0 && t0.mugs > 2) out.unload = await g.api.unloadTap(out.tap, t0.slot, t0.mugs - 2);
  out.brews = (await g.api.getTavern()).brews;
  out.rig = Object.keys(g.rig);
  out.me = Object.keys(g.me);
  return out;
}, !!process.env.READY);
console.log(JSON.stringify(info));
await page.waitForTimeout(1500);
await shot('1-far');
// Walk behind the bar to the taps and zoom in like the owner's phone shot.
await page.evaluate(async () => {
  const g = window.__ph3d;
  const tap = g.view.items.find((i) => i.typeId === 'tap_stand');
  await g.api.walk({ x: tap.x + 16, y: tap.y - 48 });
  g.rig.zoomBy(1.9);
});
await page.waitForTimeout(5000);
await shot('2-busy');
console.log(JSON.stringify(await page.evaluate(() => {
  const g = window.__ph3d;
  const r = (e) => { const b = e.getBoundingClientRect(); return `${e.className} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} ${e.getAttribute('aria-label') ?? ''}`; };
  return { low: g.tavern.store.view.lowStock, cooks: g.tavern.store.view.cooks, items: g.view.items.map((i) => `${i.uid}:${i.typeId}`).join(' '), marks: [...document.querySelectorAll('.wm, .wm-edge, .service-tag, .service-edge')].filter((e) => e.offsetParent !== null).map(r), hud: ['.hud3d-top', '.hud3d-col', '.rot3d-compass'].map((q) => r(document.querySelector(q))) };
})));
await page.waitForTimeout(19000);
await shot('3-ready');
if (process.env.EMPTY) {
  await page.evaluate(async () => {
    const g = window.__ph3d;
    const tap = g.view.items.find((i) => i.typeId === 'tap_stand');
    await g.api.unloadTap(tap.uid, 0, 'all');
  });
  await page.waitForTimeout(2500);
  await shot('4-empty');
}
console.log(log.join('\n'));
await b.close();
