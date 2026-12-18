// A9 travelling bard shots (coder 18 Dec): ONE browser, phone viewport. node e2e/_bardA9.mjs [port]
// A new game with ?stage=0 sits in the tavern; after BARD_SETTLE_MS (40 s) with a seated guest the bard walks in and plays 2 min.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const PORT = process.argv[2] || '5583';
const OUT = 'docs/art-sheets/bard-a9';
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') log.push('console ' + m.text().slice(0, 200)); });
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, scale: 'css' });
const wait = (ms) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine', 'Skip']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) { await l.tap().catch(() => {}); await wait(500); }
  }
};
await page.goto(BASE); await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
  await wait(800);
  await page.getByText('Open my tavern').click().catch(() => {});
}
await wait(3000); await dismiss();
const t0 = Date.now();
const seen = async () => page.evaluate(() => [...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' | '));
let n = 0;
let k = 0;
while (Date.now() - t0 < 200_000) {
  await wait(5_000);
  k++;
  const play = page.locator('.toast button:visible:has-text("Play")').first();
  if (await play.count()) {
    await shot('bard-end-toast');
    await play.tap().catch(() => {}); await wait(1500);
    await shot('bardbeat-taught');
    log.push(`t=${Math.round((Date.now() - t0) / 1000)}s tunes: ${await page.evaluate(() => [...document.querySelectorAll('.bard-tune')].map((e) => e.textContent + (e.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(', '))}`);
    break;
  }
  if (k % 3) continue;
  await dismiss();
  n++;
  await shot(`bard-${String(n).padStart(2, '0')}`);
  log.push(`t=${Math.round((Date.now() - t0) / 1000)}s toast: ${await seen()}`);
}
console.log(log.join('\n'));
await b.close();
