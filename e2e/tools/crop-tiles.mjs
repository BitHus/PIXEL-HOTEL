// Artist FV2: one tile per crop (three-models.html?crops=1&crop=<id>: sprout, small, ripe side by side), all at the SAME zoom.
// Usage: [ZOOM=110] [TW=420] [TH=240] [PORT=5391] [NIGHT=0] node e2e/tools/crop-tiles.mjs <outdir> [id,id,...]
// Then: magick montage <outdir>/*.png -tile 3x -geometry +4+4 -background "#181425" docs/art-sheets/crops-fv2.png
import { chromium } from 'playwright';
import fs from 'node:fs';
const IDS = 'turnip,potato,carrot,beet,onion,leek,pepper,berry,pumpkin,sunmelon,honey_root,brown_cap,glowcap';
const [out, list = IDS] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(process.env.TW ?? 420), height: Number(process.env.TH ?? 240) }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.hud,#labels{display:none!important}'; document.head.appendChild(st); }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const ids = list.split(',');
for (const [i, id] of ids.entries()) {
  await page.goto(`http://localhost:${process.env.PORT ?? 5391}/three-models.html?crops=1&crop=${id}&zoom=${process.env.ZOOM ?? 110}&night=${process.env.NIGHT ?? 0}`);
  await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const count = await page.textContent('#count');
  console.log(id, count?.replace(/^.*?;\s*/, ''));
  await page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}_${id}.png` });
}
console.log('tiles', ids.length, 'errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
