// DIGITS 19 DEC (coder): the pixel digit 6 vs 8 check on the HUD, forge costs and wardrobe counts,
// at 412x915 and 360x780, at device scale 1 (what the testers shoot) and 2.625 (a real phone). Usage: node e2e/tools/digits-19dec.mjs <port> <outdir> [tag]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'test-results/digits19';
const tag = process.argv[4] ?? 'before';
mkdirSync(out, { recursive: true });
const url = `http://localhost:${port}/three.html?notitle&e2e&stage=0`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const dpr of [1, 2.625]) for (const [name, w, h] of [['p360', 360, 780], ['p412', 412, 915]]) {
  const id = `${tag}-${name}-d${dpr}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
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
  await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k);
      if (!v || !v.includes('"materials"') || !v.startsWith('{')) continue;
      try {
        const s = JSON.parse(v);
        const st = s.state ?? s;
        if (!st.player?.materials) continue;
        Object.assign(st.player.materials, { iron_bar: 6, copper_bar: 6, bone: 68, marble: 6, crystal: 16, quartz: 6, obsidian: 8, copper_ore: 66, iron_ore: 86 });
        st.player.wardrobe = { ...(st.player.wardrobe ?? {}), glowcap_helm: 6, tunic: 8, feather_cap: 7 };
        localStorage.setItem(k, JSON.stringify(s));
      } catch {}
    }
  });
  await page.reload();
  await page.waitForTimeout(5000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${id}-0-hud.png` });
  await page.locator('#ui .gm3d-btn').first().click();
  await page.waitForTimeout(400);
  await page.locator('.gm3d-tile:has-text("Workshop")').first().click();
  await page.waitForTimeout(600);
  await page.locator('.tab-btn:has-text("Forge")').first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${id}-1-forge.png` });
  const ovf = await page.evaluate(() => [...document.querySelectorAll('#ui *')].filter((e) => e instanceof HTMLElement && e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.children.length === 0).map((e) => `${e.className}:${e.textContent?.slice(0, 20)}`).slice(0, 8));
  console.log(id, 'forge text overflow:', JSON.stringify(ovf));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.locator('#ui .gm3d-btn').first().click();
  await page.waitForTimeout(400);
  await page.evaluate(() => [...document.querySelectorAll('#ui button, .gm3d-tile')].find((e) => /^Wardrobe/.test((e.getAttribute('aria-label') ?? e.textContent ?? '').trim()))?.click());
  await page.waitForTimeout(2500);
  const sp = page.locator('.wd3d-view').nth(1);
  if (await sp.count()) { await sp.tap(); await page.waitForTimeout(800); }
  await page.screenshot({ path: `${out}/${id}-2-wardrobe.png` });
  await ctx.close();
}
await browser.close();
