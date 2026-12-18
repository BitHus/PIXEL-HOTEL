// M-C PICK FITTINGS (coder 18 Dec): the Workshop Forge tab with the pick fittings under the pickaxe tree, at 360x780 and 412x915.
// A new game, then the save gets a steel pickaxe + the Pry wedge + some mine finds, reload, Menu > Workshop > Forge, scroll to the pickaxe.
// Usage: node e2e/_pickfit18.mjs <port> <outdir>   (dev server: cd client && npx vite --port <port>)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '4197';
const out = process.argv[3] ?? 'test-results/pickfit';
mkdirSync(out, { recursive: true });
const url = `http://localhost:${port}/three.html?notitle&e2e&stage=0`;
const GIVE = { iron_bar: 3, bone: 5, marble: 2, crystal: 2, quartz: 1, mithril_bar: 1, obsidian: 2 };
const GEAR = ['copper_pickaxe', 'iron_pickaxe', 'steel_pickaxe', 'pickup_pry_wedge'];

const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [name, w, h] of [['p360', 360, 780], ['p412', 412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click();
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(2500);
  const patched = await page.evaluate(([give, gear]) => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k);
      if (!v || !v.includes('"materials"') || !v.startsWith('{')) continue;
      try {
        const s = JSON.parse(v);
        const st = s.state ?? s;
        if (!st.player?.materials) continue;
        Object.assign(st.player.materials, give);
        st.player.gear = [...new Set([...(st.player.gear ?? []), ...gear])];
        localStorage.setItem(k, JSON.stringify(s));
        return k;
      } catch {}
    }
    return null;
  }, [GIVE, GEAR]);
  console.log(name, 'save patched:', patched);
  await page.reload();
  await page.waitForTimeout(4500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.locator('#ui .gm3d-btn').first().click();
  await page.waitForTimeout(400);
  await page.locator('.gm3d-tile:has-text("Workshop")').first().click();
  await page.waitForTimeout(600);
  await page.locator('.tab-btn:has-text("Forge")').first().click();
  await page.waitForTimeout(400);
  const found = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.forge-tier')].find((x) => x.textContent?.includes('Geode chisel'));
    row?.scrollIntoView({ block: 'center' });
    return !!row;
  });
  console.log(name, 'pick fitting row found:', found);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-forge-pick.png` });
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join('\n') : 'no page errors');
