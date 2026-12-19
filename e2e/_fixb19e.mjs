// TESTER 19 DEC E fixes (coder): forge Mine gear under the pickaxe, crypt door outlines with the Elder crypt, wardrobe digits, guide square line.
// Usage: node e2e/_fixb19e.mjs <port> <outdir>   (dev server: cd client && npx vite --port <port>)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5291';
const out = process.argv[3] ?? 'test-results/fixb19e';
mkdirSync(out, { recursive: true });
const url = `http://localhost:${port}/three.html?notitle&e2e&stage=0`;
const GIVE = { iron_bar: 3, copper_bar: 2, bone: 5, marble: 2, crystal: 2, quartz: 1, obsidian: 2 };
const GEAR = ['copper_pickaxe'];

const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [name, w, h] of [['p360', 360, 780], ['p412', 412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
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
  await page.evaluate(([give, gear]) => {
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
        st.player.seen = { ...(st.player.seen ?? {}), 'enemy:bone_king': { count: 1, firstSeenAt: 1 } };
        st.player.wardrobe = { ...(st.player.wardrobe ?? {}), glowcap_helm: 2, tunic: 3, feather_cap: 2 };
        localStorage.setItem(k, JSON.stringify(s));
      } catch {}
    }
  }, [GIVE, GEAR]);
  await page.reload();
  await page.waitForTimeout(5000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 1. forge
  await page.locator('#ui .gm3d-btn').first().click();
  await page.waitForTimeout(400);
  await page.locator('.gm3d-tile:has-text("Workshop")').first().click();
  await page.waitForTimeout(600);
  await page.locator('.tab-btn:has-text("Forge")').first().click();
  await page.waitForTimeout(400);
  const order = await page.evaluate(() => {
    const heads = [...document.querySelectorAll('.forge-upgrades h3')].map((x) => x.textContent?.trim());
    [...document.querySelectorAll('.forge-upgrades h3')].find((x) => x.textContent?.includes('Mine gear'))?.scrollIntoView({ block: 'center' });
    return heads;
  });
  console.log(name, 'forge heads:', JSON.stringify(order));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-1-forge.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  // 2. wardrobe
  await page.locator('#ui .gm3d-btn').first().click();
  await page.waitForTimeout(400);
  await page.evaluate(() => [...document.querySelectorAll('#ui button, .gm3d-tile')].find((e) => /^Wardrobe/.test((e.getAttribute('aria-label') ?? e.textContent ?? '').trim()))?.click());
  await page.waitForTimeout(2500);
  const sp = page.locator('.wd3d-view').nth(1);
  if (await sp.count()) { await sp.tap(); await page.waitForTimeout(1000); }
  console.log(name, 'views:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.wd3d-view')].map((e) => e.textContent))));
  await page.evaluate(() => document.querySelector('.wd3d-set')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-2-wardrobe.png` });
  await page.evaluate(() => document.querySelector('.wd3d-viewbar')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-2b-wardrobe.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  // 3. crypt door question, then the Elder crypt
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(1500);
  const outl = () => page.evaluate(() => [...document.querySelectorAll('.daily-crypt-btn')].map((b) => `${b.textContent}:${b.classList.contains('on')}`));
  console.log(name, 'door start:', JSON.stringify(await outl()));
  await page.locator('.elder-tier-btn').first().click();
  await page.waitForTimeout(400);
  console.log(name, 'elder on:', JSON.stringify(await outl()));
  await page.evaluate(() => document.querySelector('.elder-tier-btn')?.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${out}/${name}-3-crypt.png` });
  await page.locator('[data-run="random"]').first().click();
  await page.waitForTimeout(300);
  console.log(name, 'random again:', JSON.stringify(await outl()));
  await page.locator('[data-run="elders"]').first().click();
  await page.locator('[data-run="elders"]').first().click();
  await page.waitForTimeout(300);
  console.log(name, 'elder off:', JSON.stringify(await outl()));
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join('\n') : 'no page errors');
