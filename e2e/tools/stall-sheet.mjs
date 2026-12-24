// MARKET M2: every castle square stall from four sides on the town preview page (no HUD). Dev tool, not in the build.
//   node e2e/tools/stall-sheet.mjs <port> <outDir> <tag> [--only=id,id] [--yaws=45,135,225,315] [--season=midwinter] [--night] [--clear]
// Writes <outDir>/stalls-<tag>.png: one column per stall, one row per camera angle. --clear hides what stands between camera and stall.
// Start your own dev server first (npx vite --port <port> in client/). One headless browser, GPU (d3d11); it closes itself.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(root + '/')('playwright');
const rest = process.argv.slice(2);
const [port, out, tag] = rest.filter((a) => !a.startsWith('--'));
const flag = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
if (!port || !out || !tag) throw new Error('usage: stall-sheet.mjs <port> <outDir> <tag>');
const data = JSON.parse(fs.readFileSync(`${root}/shared/data/stalls.json`, 'utf8'));
const only = flag('only', '').split(',').filter(Boolean);
const stalls = data.stalls.filter((s) => only.length === 0 || only.includes(s.id));
const yaws = flag('yaws', '45,135,225,315').split(',').map(Number);
const [w, h] = [300, 330];
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.goto(`http://localhost:${port}/three-town.html?at=24,20&yaw=45&zoom=1&hour=${flag('hour', '12')}&night=${rest.includes('--night') ? 1 : 0}${flag('season', '') ? `&season=${flag('season', '')}` : ''}`);
  await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 180_000 });
  const cells = [];
  for (const yaw of yaws)
    for (const s of stalls) {
      await page.evaluate((o) => window.__town.shot(o), { at: [s.cell.c + 1.5 - Math.sin((yaw * Math.PI) / 180) * 1.1, s.cell.r + 0.9 - Math.cos((yaw * Math.PI) / 180) * 1.1], yaw, zoom: 2.1, clear: rest.includes('--clear') ? 3.6 : null });
      cells.push(`<div style="position:relative"><img src="data:image/png;base64,${(await page.locator('canvas').first().screenshot()).toString('base64')}" style="display:block"><b style="position:absolute;left:2px;top:2px;background:#181425;color:#fee761;font:12px monospace;padding:1px 4px">${s.id} ${yaw}</b></div>`);
    }
  const sheet = await browser.newPage({ viewport: { width: w * stalls.length, height: 100 } });
  await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${stalls.length},${w}px)">${cells.join('')}</body>`);
  await sheet.waitForTimeout(500);
  await sheet.screenshot({ path: `${out}/stalls-${tag}.png`, fullPage: true });
} finally {
  await browser.close();
}
