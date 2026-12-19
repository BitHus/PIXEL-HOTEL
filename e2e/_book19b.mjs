// BOOK 19 DEC B look check: the Fish tab next-week weigh-in line and the Enemies tab elder lines.
// Usage: node e2e/_book19b.mjs <port> <WxH> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';
const PORT = process.argv[2];
const [W, H] = process.argv[3].split('x').map(Number);
const OUT = process.argv[4];
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0&notitle`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push(`pageerror ${String(e).slice(0, 200)}`));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png`, scale: 'css' });
await page.goto(BASE);
await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
  await wait(800);
  await page.getByText('Open my tavern').click().catch(() => {});
}
await wait(6000);
// Seed two weigh-in weeks into the save (the same seen keys weighIn.ts writes), then reload.
const seeded = await page.evaluate(() => {
  const week = Math.floor((Date.now() - Date.UTC(1970, 0, 5)) / (7 * 86400000));
  let hit = null;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    const raw = localStorage.getItem(k);
    if (!raw || !raw.includes('"seen"')) continue;
    try {
      const o = JSON.parse(raw);
      const seen = o?.state?.player?.seen;
      if (!seen) continue;
      seen[`weighcm:${week - 1}`] = { count: 31, firstSeenAt: 1 };
      seen[`weighin:${week - 1}`] = { count: 2, firstSeenAt: 1 };
      seen[`weighcm:${week}`] = { count: 22, firstSeenAt: 1 };
      seen['enemy:skeleton'] = { count: 9, firstSeenAt: 1 }; seen['enemy:slime'] = { count: 4, firstSeenAt: 1 };
      seen['elder:skeleton'] = { count: 3, firstSeenAt: 1 }; seen['elder:slime'] = { count: 1, firstSeenAt: 1 }; seen['elder:bat'] = { count: 0, firstSeenAt: 1 };
      localStorage.setItem(k, JSON.stringify(o));
      hit = k;
    } catch {}
  }
  return hit;
});
console.log('seeded', seeded);
await page.reload();
await wait(9000);
for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine']) {
  const l = page.locator(`button:visible:has-text("${t}")`).first();
  if (await l.count()) { await l.tap().catch(() => {}); await wait(600); }
}
await page.evaluate(() => window.dispatchEvent(new CustomEvent('pb-hub-event', { detail: 'book' })));
await wait(1200);
let open = await page.locator('.book-progress:visible').count();
if (!open) {
  await page.evaluate(() => document.querySelector('.hud3d-menu, button[aria-label="Menu"], button[title^="Menu"]')?.click());
  await wait(800);
  await page.locator('.gm3d-grid > button:has-text("Book")').first().click().catch(() => {});
  await wait(1200);
  open = await page.locator('.book-progress:visible').count();
}
console.log('book open', open);
const tab = async (name) => {
  await page.locator(`[role="tab"][title="${name}"], [role="tab"][aria-label="${name}"], button[title="${name}"]`).first().click().catch((e) => console.log('tab miss', name, String(e).slice(0, 80)));
  await wait(900);
};
await tab('Fish');
const lines = await page.evaluate(() => [...document.querySelectorAll('.book-best')].map((e) => e.textContent));
console.log('fish lines', JSON.stringify(lines));
await shot('fish');
await tab('Enemies');
const elines = await page.evaluate(() => [...document.querySelectorAll('.book-best')].map((e) => e.textContent));
console.log('enemy lines', JSON.stringify(elines));
await shot('enemies');
console.log('errors', log.length, log.slice(0, 3).join(' | '));
await b.close();
