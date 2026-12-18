import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto(`${base}/three.html?e2e&notitle`);
await page.waitForTimeout(6000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (let i = 0; i < 5; i++) { const l = page.locator('button:visible').filter({ hasText: /Open my tavern|Next: your room|Thanks|Begin/i }).first(); if (await l.count()) { await l.click(); await page.waitForTimeout(2500); } }
await page.waitForTimeout(4000);
await page.locator('.g2').first().click({ force: true }).catch(() => {});
await page.waitForTimeout(800);
console.log('skip shown', await page.locator('.g2-skip:visible').count());
await page.screenshot({ path: `${out}/412-guide-open.png` });
await browser.close();
