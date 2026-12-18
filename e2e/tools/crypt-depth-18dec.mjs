// BIG-CRYPT-1 short look: the crypt floor line with the mood's rule word + the floor card toast, then the open rune gate's Ward / Mend
// card near the stairs, at 412x915 and 360x780. node e2e/tools/crypt-depth-18dec.mjs <port> [outdir]   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'docs/art-sheets/crypt-depth-18dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

for (const [w, h] of [[412, 915], [360, 780]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const go = page.locator('button:has-text("Open my tavern")').first();
  if (await go.count()) await go.click().catch(() => {});
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(900);
  for (let i = 0; i < 2; i++) {
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(1200);
  const facts = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    return { floor: r.floor, runeFloor: r.runeFloor, moodRules: r.moodRules, runes: r.runes && { need: r.runes.need, got: r.runes.got }, line: document.querySelector('.crypt3d-floor')?.textContent };
  });
  console.log(w, JSON.stringify(facts));
  await page.screenshot({ path: `${out}/${w}-entry.png` });
  // The gate open: every key taken, the player two blocks from the stairs, no enemies.
  await page.evaluate(() => {
    const st = window.__ph3d.api.state;
    const r = st.run;
    const rf = r.runeFloor ?? r.floor;
    const ex = r.map.exit;
    st.run = { ...r, enemies: [], floor: rf, runes: { floor: rf, items: [], need: 3, got: 3 }, player: { ...r.player, hp: Math.ceil(r.player.maxHp / 3), x: (ex.c - 2) * 32 + 16, y: ex.r * 32 + 16, path: [] } };
  });
  await page.waitForTimeout(1500);
  const card = await page.evaluate(() => [...document.querySelectorAll('.crypt3d-gift-title')].filter((e) => e.offsetParent).map((e) => e.textContent));
  console.log(w, 'cards', JSON.stringify(card));
  await page.screenshot({ path: `${out}/${w}-gate.png` });
  const mend = page.locator('.crypt3d-gift-btn:has-text("Mend")').first();
  if (await mend.count()) await mend.click().catch(() => {});
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${w}-mend.png` });
  console.log(w, 'gate', JSON.stringify(await page.evaluate(() => window.__ph3d.api.state.run.gate ?? null)));
  await ctx.close();
}
console.log('errors', errors.slice(0, 6).join(' | ').slice(0, 600));
await browser.close();
