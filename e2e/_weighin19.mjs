// node weigh.mjs <port> <WxH> <outdir>
import { chromium } from 'playwright';
const PORT = process.argv[2];
const [W, H] = process.argv[3].split('x').map(Number);
const OUT = process.argv[4];
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png`, scale: 'css' });
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine', 'Skip']) {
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
await wait(6000); await dismiss();
await page.evaluate(() => window.__ph3d.places.openKind('lakeside', true)); await wait(6000); await dismiss();
await shot('a-lake');
let cast = false;
for (const [fx, fy] of [[0.8, 0.5], [0.7, 0.48], [0.9, 0.42], [0.62, 0.52]]) {
  await page.touchscreen.tap(W * fx, H * fy); await wait(4500);
  const note = await page.locator('.fish-note:visible').first().innerText().catch(() => '');
  if (note) { cast = true; console.log('note:', note); break; }
}
await shot('b-wait');
console.log('cast', cast, log.join(' | '));
await b.close();
