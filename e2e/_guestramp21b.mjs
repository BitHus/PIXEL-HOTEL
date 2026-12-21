// GUEST RAMP 21 Dec (packages B + D), one short look at 360x780: the Renown panel's guest line and rank cards on a new game, then at
// rank 1 with 3 served; and the square's tavern figures state after a while. Usage: dev server first, then  node e2e/_guestramp21b.mjs [port=5391].
// Output: docs/art-sheets/guestramp21/b-*.png + b-log.json.
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import fs from 'fs';

const PORT = process.argv[2] ?? '5391';
const OUT = fileURLToPath(new URL('../docs/art-sheets/guestramp21/', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 300)));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${OUT}${name}.png`, scale: 'css' });
await page.goto(`http://127.0.0.1:${PORT}/three.html?e2e`);
const nameBox = page.getByLabel('Display name');
await nameBox.waitFor({ timeout: 60000 }).catch(() => undefined);
if (await nameBox.count()) {
  await nameBox.fill('Tess');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().tap().catch(() => undefined); await wait(800); }
}
await page.waitForFunction(() => window.__ph3d?.api && window.__ph3d?.tavern?.openRenown, null, { timeout: 90000 });
await wait(2000);
const panelText = () => page.evaluate(() => document.querySelector('.renown-panel')?.innerText ?? null);
await page.evaluate(() => window.__ph3d.tavern.openRenown());
await wait(700);
const fresh = await panelText();
await shot('b-01-renown-new');
// Rank 1 with the first guests served.
await page.evaluate(async () => {
  const a = window.__ph3d.api;
  a.state.tavern.renown = 160;
  a.state.player.seen['served:root_ale'] = { count: 5, firstSeenAt: 0 };
  await window.__ph3d.tavern.store?.refresh?.();
  window.__ph3d.tavern.openRenown();
});
await wait(700);
const rank1 = await panelText();
await shot('b-02-renown-rank1');
fs.writeFileSync(`${OUT}b-log.json`, JSON.stringify({ fresh, rank1, errors }, null, 1));
console.log(JSON.stringify({ fresh, rank1, errors: errors.slice(0, 5) }));
await b.close();
