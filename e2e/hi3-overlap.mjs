// HI3 NO ICON OVER TEXT: Playwright check at 360x740 and 412x915 (NOT run by the ui worker; a tester runs it:
// `npm run build` then `npx vite preview` and `node e2e/hi3-overlap.mjs http://127.0.0.1:4173`).
// For every icon + text row (toast, hotbar name, panel rows) the icon box and the text box must not share area; at most 2 toasts show.
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:5394';
const sizes = [{ width: 360, height: 740 }, { width: 412, height: 915 }];
const ROWS = ['.toast', '.pieces-row', '.inv3d-cell', '.panel-row', '.menu-tile'];
const area = (a, b, tol = 0.5) => {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left) - tol;
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) - tol;
  return w > 0 && h > 0 ? w * h : 0;
};
const b = await chromium.launch();
let bad = 0;
for (const viewport of sizes) {
  const ctx = await b.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(`${base}/three.html?e2e&stage=0`);
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(3000);
  const found = await page.evaluate((rows) => {
    const out = [];
    for (const sel of rows) {
      for (const row of document.querySelectorAll(sel)) {
        const icon = row.querySelector('img, svg, canvas, [class*="icon"]');
        const text = row.querySelector('[class*="text"], [class*="name"], span');
        if (!icon || !text || icon === text || icon.contains(text) || text.contains(icon)) continue;
        const r = (e) => e.getBoundingClientRect();
        out.push({ sel, icon: r(icon).toJSON(), text: r(text).toJSON(), label: (row.textContent ?? '').slice(0, 30) });
      }
    }
    return { rows: out, toasts: [...document.querySelectorAll('.toast:not([hidden])')].length };
  }, ROWS);
  for (const f of found.rows) {
    if (f.icon.width === 0 || f.text.width === 0) continue;
    if (area(f.icon, f.text) > 0) {
      bad++;
      console.log(`OVERLAP ${viewport.width}px ${f.sel} "${f.label}"`);
    }
  }
  if (found.toasts > 2) {
    bad++;
    console.log(`TOO MANY TOASTS ${viewport.width}px: ${found.toasts}`);
  }
  console.log(`${viewport.width}x${viewport.height}: ${found.rows.length} rows checked`);
  await ctx.close();
}
await b.close();
process.exit(bad ? 1 : 0);
