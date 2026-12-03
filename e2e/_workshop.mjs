// WORKSHOP R1 (ui, 2 Dec): shots of the Workshop panel (Crafting, Carpentry, Blacksmith, Forge) in the 3D game at phone sizes.
// A new game is made, then the save gets some materials (so cards show craftable, short and owned states), the page reloads,
// Menu > Workshop opens and each tab is shot (top + scrolled). With `craft` as 4th arg it also presses the first Craft and shoots the moment.
// Usage: node e2e/_workshop.mjs <port> <outdir> [tag] [craft]   (dev server: cd client && npx vite --port <port>)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '4197';
const out = process.argv[3] ?? 'test-results/workshop';
const tag = process.argv[4] ?? 'shot';
const doCraft = process.argv[5] === 'craft';
mkdirSync(out, { recursive: true });
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const GIVE = { wood: 9, cloth: 5, bone: 7, crystal: 1, planks: 6, stone: 9, clay: 4, glass: 2, dirt: 3, copper_ore: 7, iron_ore: 2, copper_bar: 3, iron_bar: 1, driftwood: 3 };

const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [name, w, h] of [['p360', 360, 780], ['p412', 412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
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
  // Give materials through the save, then reload.
  const patched = await page.evaluate((give) => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k);
      if (!v || !v.includes('"materials"') || !v.startsWith('{')) continue;
      try {
        const s = JSON.parse(v);
        const st = s.state ?? s;
        if (!st.player?.materials) continue;
        Object.assign(st.player.materials, give);
        localStorage.setItem(k, JSON.stringify(s));
        return k;
      } catch {}
    }
    return null;
  }, GIVE);
  console.log(name, 'save patched:', patched);
  await page.reload();
  await page.waitForTimeout(4500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const menu = page.locator('#ui .gm3d-btn').first();
  await menu.click();
  await page.waitForTimeout(400);
  await page.locator('.gm3d-tile:has-text("Workshop")').first().screenshot({ path: `${out}/${tag}-${name}-tile.png` }).catch(() => {});
  await page.screenshot({ path: `${out}/${tag}-${name}-menu.png` });
  await page.locator('.gm3d-tile:has-text("Workshop")').first().click();
  await page.waitForTimeout(600);
  const tabs = page.locator('.panel:has(> .panel-frame > .panel-title:text-is("Workshop")) .panel-tabs .tab-btn');
  const n = await tabs.count();
  for (let i = 0; i < n; i++) {
    await tabs.nth(i).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/${tag}-${name}-tab${i}.png` });
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.panel-body')].find((x) => x.offsetHeight > 0 && x.parentElement.querySelector('.panel-title')?.textContent === 'Workshop');
      if (b) b.scrollTop = b.scrollHeight / 2;
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/${tag}-${name}-tab${i}-mid.png` });
  }
  // Size checks: every button in the panel at least 44 px tall, nothing wider than the screen.
  const bad = await page.evaluate((vw) => {
    const r = [];
    for (const b of document.querySelectorAll('.panel:not([hidden]) button')) {
      const q = b.getBoundingClientRect();
      if (q.width === 0) continue;
      if (q.height < 43.5 || q.width < 43.5) r.push(`small ${b.className} "${b.textContent}" ${Math.round(q.width)}x${Math.round(q.height)}`);
      if (q.right > vw + 0.5) r.push(`off-screen ${b.textContent}`);
    }
    return r;
  }, w);
  console.log(name, 'size issues:', bad.length ? bad.join(' | ') : 'none');
  if (doCraft) {
    await tabs.nth(1).click();
    await page.waitForTimeout(300);
    const b = page.locator('.workshop-panel button.ws-craft:not([disabled])').first();
    if (await b.count()) {
      await b.click();
      for (const t of [120, 380]) {
        await page.waitForTimeout(t === 120 ? 120 : 260);
        await page.screenshot({ path: `${out}/${tag}-${name}-craft-${t}.png` });
      }
    } else console.log(name, 'no craftable card');
  }
  await ctx.close();
}
await browser.close();
console.log('errors:', errors.length ? errors.join('\n') : 'none');
