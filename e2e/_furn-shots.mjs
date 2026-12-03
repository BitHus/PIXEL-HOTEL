// Artist: before/after tiles of chosen furniture from the dev gallery on two servers (before tree, after tree), 2 frames each.
// Usage: node e2e/_furn-shots.mjs <outdir> <id:zoom:night,...> [beforePort] [afterPort] [frameGapMs]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [out, list, bp = '5392', ap = '5391', gap = '170'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const T = Number(process.env.TILE ?? 360);
const ctx = await browser.newContext({ viewport: { width: T, height: T }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.hud,#labels{display:none!important}'; document.head.appendChild(st); }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
for (const spec of list.split(',')) {
  const [id, zoom = '60', night = '0', turn = '0'] = spec.split(':');
  for (const [tag, port] of [['before', bp], ['after', ap]]) {
    await page.goto(`http://localhost:${port}/three-models.html?only=${id}&zoom=${zoom}&night=${night}&turn=${turn}`);
    await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 20000 });
    await page.waitForTimeout(900);
    const name = `${id}-z${zoom}-n${night}-t${turn}`;
    await page.screenshot({ path: `${out}/${name}-${tag}-1.png` });
    await page.waitForTimeout(Number(gap));
    await page.screenshot({ path: `${out}/${name}-${tag}-2.png` });
  }
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
