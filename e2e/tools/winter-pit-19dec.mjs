// TESTER 19 DEC L1 + L3 (artist winter-land 19 Dec): park strollers off the wet shore, and the body in a one-block land pit. node e2e/tools/winter-pit-19dec.mjs <port> <WxH> <outDir>
// Shots: the park after a minute of strolling, and the land pit (before = pit look forced off: only the head; after = the fix).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const PORT = process.argv[2] || '5437';
const [W, H] = (process.argv[3] || '412x915').split('x').map(Number);
const OUT = process.argv[4] || 'shots';
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0&notitle&season=midwinter&hour=20.5`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror ' + String(e).slice(0, 300)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.routeWebSocket(/.*/, () => {});
const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png`, scale: 'css' });
const wait = (ms) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine', 'Not now', 'Cancel']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) { await l.tap().catch(() => {}); await wait(600); }
  }
};
await page.goto(BASE); await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
  await wait(800);
  await page.getByText('Open my tavern').click().catch(() => {});
}
await wait(7000); await dismiss();
// Park arrival
await page.evaluate(() => window.__ph3d.places.enterPark?.()); await wait(7000); await dismiss();
const av = await page.evaluate(() => { const ph = window.__ph3d; const p = ph.me.c.root.position.clone(); p.y += 0.8; p.project(ph.rig.camera); return { kind: ph.view.room.kind, x: Math.round((p.x + 1) * innerWidth / 2), y: Math.round((1 - p.y) * innerHeight / 2), zoom: +ph.rig.camera.zoom.toFixed(3) }; });
console.log('park', JSON.stringify(av));
await wait(45000); await shot('park-45s');
// Land pit
await page.evaluate(() => window.__ph3d.places.openKind('shop', true)); await wait(5000); await dismiss();
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden')); await wait(7000); await dismiss();
console.log('land', await page.evaluate(() => window.__ph3d.realm.active));
const c = await page.evaluate(() => window.__ph3d.realm.e2e.cell);
console.log('feet', JSON.stringify(c));
for (let i = 0; i < 30; i++) {
  const k = await page.evaluate((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y - 1, c.z), c);
  if (k === 'air') break;
  await page.evaluate((c) => window.__ph3d.realm.e2e.punch(c.x, c.y - 1, c.z), c); await wait(320);
}
await wait(2500);
console.log('feet now', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.cell)), 'pit', await page.evaluate(() => window.__ph3d.realm.xrayPit?.()));
await page.evaluate(() => window.__ph3d.realm.zoom?.(1.6)); await wait(900);
await shot('pit-after');
await page.evaluate(() => { const r = window.__ph3d.realm; r.__orig = r.xrayPit; r.xrayPit = () => false; }); await wait(400);
await shot('pit-before');
await page.evaluate(() => { const r = window.__ph3d.realm; r.xrayPit = r.__orig; });
await b.close();
