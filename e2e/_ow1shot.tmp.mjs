import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { writeFileSync } from 'node:fs';
const S = process.argv[2];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const shots = {};
let realmJson = null;
for (const [name, port] of [['before', 5395], ['after', 5396]]) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('http://localhost:' + port + '/three.html?notitle&e2e&world=one');
  await page.waitForTimeout(2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); }
  await page.waitForTimeout(3500);
  if (realmJson) await page.evaluate((j) => { window.__ph3d.api.state.realm = JSON.parse(j); }, realmJson);
  else realmJson = await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.realm));
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(4000);
  await page.evaluate(() => { document.querySelectorAll('body > *:not(canvas)').forEach((e) => { if (!e.querySelector('canvas')) e.style.visibility = 'hidden'; }); });
  await page.waitForTimeout(500);
  const buf = await page.locator('canvas').first().screenshot();
  writeFileSync(`${S}/realm-${name}.png`, buf);
  shots[name] = PNG.sync.read(buf);
  await ctx.close();
}
const a = shots.before, b = shots.after; const diff = new PNG({ width: a.width, height: a.height });
const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
writeFileSync(`${S}/realm-diff.png`, PNG.sync.write(diff));
console.log('diff px', n, 'of', a.width * a.height, ((100 * n) / (a.width * a.height)).toFixed(2) + '%');
await browser.close();
