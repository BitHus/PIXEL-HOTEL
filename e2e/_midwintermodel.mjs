// Midwinter lantern string model + icons in the model gallery. Usage: PW_CHROME=<chrome> node e2e/_midwintermodel.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5190';
const out = process.argv[3] ?? 'test-results/midwinter';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 700, height: 500 } })).newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
for (const night of ['0', '1']) {
  await page.goto(`http://localhost:${port}/three-models.html?only=midwinter_lantern_string&fit=1&night=${night}`);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/model-night${night}.png` });
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
