// Artist furniture audit: one tile per furniture type from the dev model gallery (game camera: ortho iso yaw 45, 30 down).
// Usage: [STATS=1] [OLD=1] [NIGHT=1] node e2e/tools/furn-tiles.mjs <outdir> [id,id,...|all] [port]   (needs `npx vite --port <port>` in client/)
import { chromium } from 'playwright';
import fs from 'node:fs';
const out = process.argv[2];
const port = process.argv[4] ?? '5391';
const data = JSON.parse(fs.readFileSync(new URL('./furn-ids.json', import.meta.url)));
const ids = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : data;
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(process.env.TILE ?? 300), height: Number(process.env.TILE ?? 300) }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.hud,#labels{display:none!important}'; document.head.appendChild(st); }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
for (const id of ids) {
  for (let tries = 0; tries < 4; tries++) {
    try {
      await page.goto(`http://localhost:${port}/three-models.html?only=${id}&zoom=${process.env.ZOOM ?? 68}&night=${process.env.NIGHT ?? 0}&old=${process.env.OLD ?? 0}&fit=${process.env.FIT ?? 0}`);
      await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 10000 });
      await page.waitForTimeout(600);
      if (process.env.STATS) console.log(id, (await page.locator('#count').textContent()).replace('types: 1 hand-made, 0 fallback; ', ''));
      await page.screenshot({ path: `${out}/${id}.png`, timeout: 15000 });
      break;
    } catch (e) { if (tries === 3) console.log('FAILED', id, String(e).slice(0, 80)); await page.waitForTimeout(800); }
  }
}
console.log('tiles', ids.length, 'errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
