// Artist: screenshots of dev gallery URLs. Usage: [W=412 H=915] node e2e/_furn-url.mjs <outdir> <name=query> ... (port 5391, or PORT)
import { chromium } from 'playwright';
import fs from 'node:fs';
const [out, ...specs] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(process.env.W ?? 412), height: Number(process.env.H ?? 915) }, deviceScaleFactor: Number(process.env.DPR ?? 1) });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.hud,#labels{display:none!important}'; document.head.appendChild(st); }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
for (const spec of specs) {
  const i = spec.indexOf('=');
  const [name, q] = [spec.slice(0, i), spec.slice(i + 1)];
  const port = name.startsWith('before') ? (process.env.BPORT ?? '5392') : (process.env.PORT ?? '5391');
  await page.goto(`http://localhost:${port}/three-models.html?${q}`);
  await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${name}.png` });
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
