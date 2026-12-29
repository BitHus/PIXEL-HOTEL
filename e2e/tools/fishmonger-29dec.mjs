// DEV: the fishmonger in the park at 360 x 780 and 1280 x 800: the stall (four sides), selling, bait and the questions.
// Usage: PORT=5951 OUT=<dir> node e2e/tools/fishmonger-29dec.mjs   (dev server: npx vite --port 5951 in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5951';
const OUT = process.env.OUT ?? 'test-results/fishmonger';
const SIZES = [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }].filter((s) => !process.env.ONLY || String(s.w) === process.env.ONLY);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const size of SIZES) {
    const page = await (await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, deviceScaleFactor: size.touch ? 2 : 1 })).newPage();
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0${process.env.Q ?? ''}`, { timeout: 120000 });
    const go = page.locator('button:has-text("Open my tavern")').first();
    await go.waitFor({ timeout: 120000 });
    const name = page.locator('input[type="text"], input:not([type])').first();
    if (await name.count()) await name.fill('Tess');
    await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    const shot = (n) => page.screenshot({ path: `${OUT}/${size.w}-${n}.png` });
    const press = async (sel, wait = 500) => {
      const l = page.locator(sel).first();
      if (size.touch) await l.tap(); else await l.click();
      await page.waitForTimeout(wait);
    };
    const gems = () => page.evaluate(() => window.__ph3d.api.state.player.wallet.gems);
    await page.evaluate(() => {
      const { api } = window.__ph3d;
      const s = api.state, p = s.player;
      api.state = { ...s, player: { ...p, materials: { ...p.materials, pebble_perch: 5, mudfin: 3, lantern_carp: 3, copper_trout: 2, moonscale_eel: 1 }, fishSizes: { pebble_perch: { small: 2, large: 1, huge: 0 }, lantern_carp: { small: 0, large: 1, huge: 1 }, copper_trout: { small: 0, large: 1, huge: 0 } }, fishRecords: { ...p.fishRecords, copper_trout: { cm: 50, g: 0, at: 1 } }, biggest: { ...p.biggest, copper_trout: 50 } } };
    });
    await page.evaluate(() => window.__ph3d.places.enterPark());
    await page.waitForTimeout(6000);
    await shot('1-arrive');
    await page.evaluate(() => window.__ph3d.fishmonger.open());
    await page.waitForSelector('.fishmonger:not([hidden])', { timeout: 30000 });
    await page.waitForTimeout(900);
    await shot('3-sell');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
    await shot('2-stall');
    for (let i = 1; i < 4; i++) {
      await page.keyboard.press('z');
      await page.waitForTimeout(900);
      await shot(`2-stall-turn${i}`);
    }
    await page.keyboard.press('z');
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__ph3d.fishmonger.open());
    await page.waitForSelector('.fishmonger:not([hidden])');
    await page.waitForTimeout(500);
    const before = await gems();
    await press('[data-fish="pebble_perch:medium"] .fm-head');
    await press('[data-fish="pebble_perch:medium"] .fm-step[aria-label="One more"]');
    await shot('4-several');
    await press('.fm-sell'); await shot('5-ask');
    await press('.confirm-yes', 900); await shot('6-sold');
    console.log(size.w, 'gems', before, '->', await gems());
    await press('[data-fish="moonscale_eel:medium"] .fm-head'); await press('.fm-sell'); await shot('7-rare'); await press('.confirm-panel .btn.primary');
    await press('.fm-all'); await shot('8-all'); await press('.confirm-yes', 900); await shot('9-all-sold');
    console.log(size.w, 'gems', await gems(), JSON.stringify(await page.evaluate(() => window.__ph3d.api.state.player.materials)));
    await press('.fishmonger .tab-btn[title="Bait"]'); await shot('10-bait');
    await press('[data-bait="bait_crumbs"] .fm-buy'); await shot('11-buy');
    await press('.confirm-buttons .btn:last-child', 900); await shot('12-bought');
    console.log(size.w, 'gems', await gems());
    console.log(size.w, 'small targets', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.fishmonger button')].map((b) => [b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 44 || r.height < 44)).map(([t, r]) => [t, r.width, r.height]))));
    await page.context().close();
  }
} finally {
  await browser.close();
}
