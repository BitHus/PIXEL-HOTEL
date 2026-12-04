// ARTIST WA3 rare critters r1 check. Usage: node e2e/tools/rare-critters-life.mjs <port> <outdir> [w h kind]  (needs `npx vite --port <port>` in client/)
// Headless: realm ?life=1, force sky hour + weather so a rare critter is out, look at it, the today card and the sign clamp.
import { chromium } from 'playwright';
const PORT = process.argv[2] ?? '5397';
const OUT = process.argv[3];
const W = Number(process.argv[4] ?? 412), H = Number(process.argv[5] ?? 915);
const want = process.argv[6] ?? 'glow_frog';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
if (process.env.DAYS) await page.clock.install({ time: Date.now() + Number(process.env.DAYS) * 86400000 });
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&square=0&life=1`);
await page.waitForTimeout(3500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) { const l = page.locator(sel).first(); if (await l.count()) await l.click().catch(() => {}); await page.waitForTimeout(900); }
await page.waitForTimeout(4000);
await page.evaluate(() => window.__ph3d.realm.enter());
await page.waitForTimeout(6000);
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip());
const R = 'window.__ph3d.realm.e2e';
// weather / hour per kind
let plan = { glow_frog: [['rain', null], [null, 23], [null, 1], [null, 22]], snow_fox: [['snow', null]], mist_heron: [4.5, 5, 5.5, 6, 6.5, 7, 7.5].map((h) => ['clear', h]), silver_hare: [16, 16.5, 17, 17.5, 18, 18.5, 19, 19.5].map((h) => ['clear', h]) }[want];
if (process.env.NIGHT) plan.splice(0, plan.length, [null, 23], [null, 1], [null, 22], [null, 2], [null, 0], [null, 21]);
let got = null;
outer: for (const [w, hr0] of plan) {
  for (let k = 0; k < 8; k++) {
    const hr = hr0 ?? (k * 3 + 12) % 24;
    await page.evaluate(([w, hr]) => { window.__ph3d.realm.e2e.skyWeather(w); window.__ph3d.realm.e2e.skyHour(hr); }, [w, hr]);
    await page.waitForTimeout(700);
    const c = await page.evaluate(() => window.__ph3d.realm.e2e.critters());
    if (c.rare === want) { got = { w, hr, c }; break outer; }
    if (hr0 !== null) break;
  }
}
console.log('rare', want, got ? `w=${got.w} hr=${got.hr}` : 'NOT OUT');
if (got) {
  const sp = got.c.spots.find((s) => s.kind === want);
  console.log('spot', JSON.stringify(sp));
  // walk to ~4 blocks short of it so it is in view and does not flee
  const feet = await page.evaluate(() => window.__ph3d.realm.e2e.areaProbe?.() ?? null).catch(() => null);
  await page.evaluate((z) => window.__ph3d.realm.zoom(z), Number(process.env.Z ?? 0.5));
  await page.waitForTimeout(1500);
  const s = await page.evaluate(() => window.__ph3d.realm.e2e.critters());
  console.log('stats', JSON.stringify({ calls: s.calls, rareTris: s.rareTris, rareGlow: s.rareGlow, shown: s.shown, parts: s.parts }));
  await page.addStyleTag({ content: '.rl3d-sign{visibility:hidden!important}' });
  await page.screenshot({ path: `${OUT}/life-${want}${process.env.NIGHT ? "-night" : ""}-${W}.png` });
}
// today card: leave and come back (second visit shows it)
await page.evaluate(() => window.__ph3d.realm.leave());
await page.waitForTimeout(2500);
await page.evaluate(() => window.__ph3d.realm.enter());
await page.waitForTimeout(5000);
const tc = await page.evaluate(() => window.__ph3d.realm.e2e.todayCard());
console.log('today', JSON.stringify(tc));
const box = await page.evaluate(() => { const c = document.querySelector('.rl3d-today'); const x = document.querySelector('.rl3d-today-x'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); const q = x?.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, x: q ? [q.width, q.height] : null, vw: innerWidth }; });
console.log('todayBox', JSON.stringify(box));
console.log('atCompass', await page.evaluate(() => { const c = document.querySelector('.rl3d-today'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); const e = document.elementFromPoint(r.left + 6, r.top + 30); return e ? e.className.toString().slice(0, 40) : null; }));
await page.screenshot({ path: `${OUT}/today-${W}.png` });
// a tap keeps the card (candle ring)
if (box) { await page.tap('.rl3d-today-head'); await page.waitForTimeout(400); console.log('kept', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.todayCard()))); await page.screenshot({ path: `${OUT}/today-kept-${W}.png`, clip: { x: 0, y: 0, width: W, height: 300 } }); }
// sign card clamp
const sg = await page.evaluate(() => { const c = document.querySelector('.rl3d-sign'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); return { l: r.left, r: r.right, vw: innerWidth }; });
console.log('sign', JSON.stringify(sg));
// the Book of the Land with the rare frame
await page.locator('#ui button[aria-label^="Menu"]').first().click({ timeout: 4000 }).catch((e) => console.log('no menu', String(e).slice(0, 80)));
await page.waitForTimeout(700);
await page.locator('#ui button:visible').filter({ hasText: /^Book/ }).first().click({ timeout: 4000 }).catch((e) => console.log('no book button', String(e).slice(0, 80)));
await page.waitForTimeout(800);
await page.locator('#ui button:visible').filter({ hasText: /^Land$/ }).first().click({ timeout: 4000 }).catch((e) => console.log('no land tab', String(e).slice(0, 80)));
await page.waitForTimeout(800);
const rc = page.locator('.book-card.book-land-rare').first();
if (await rc.count()) { await rc.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(300); }
console.log('rareCards', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.book-card.book-land-rare')].map((c) => ({ unseen: c.classList.contains('unseen'), name: c.querySelector('.book-name')?.textContent, w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height) })))));
await page.screenshot({ path: `${OUT}/book-land-rare-${W}.png` });
console.log('errors', errors.length, errors.slice(0, 2).join(' | ').slice(0, 300));
await b.close();
