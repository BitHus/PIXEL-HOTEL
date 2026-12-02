// Artist WG2: one tile per tree (three-models.html?trees=1&tree=<kind:stage>), all at the SAME zoom so sizes compare.
// Usage: [ZOOM=60] [TW=340] [TH=420] [PORT=5391] [NIGHT=0] node e2e/tools/trees-tiles.mjs <outdir> pick,pick,...
import { chromium } from 'playwright';
import fs from 'node:fs';
const [out, list] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(process.env.TW ?? 340), height: Number(process.env.TH ?? 420) }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.hud,#labels{display:none!important}'; document.head.appendChild(st); }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
for (const pick of list.split(',')) {
  await page.goto(`http://localhost:${process.env.PORT ?? 5391}/three-models.html?trees=1&tree=${pick}&zoom=${process.env.ZOOM ?? 60}&night=${process.env.NIGHT ?? 0}`);
  await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${pick.replace(':', '_')}.png` });
}
console.log('tiles', list.split(',').length, 'errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
