// MOB-19 short look: a dazed Tomb Ram (run dazedMs) shows the three circling stars over its head; a plain one beside it does not.
// At 412x915 and 360x780. node e2e/tools/crypt-dazed-19dec.mjs <port> [outdir]   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5419';
const out = process.argv[3] ?? 'docs/art-sheets/crypt-dazed-19dec';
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
  await page.waitForTimeout(1500);
  const facts = await page.evaluate(() => ({ dazed: window.__ph3d.api.state.run.enemies.map((e) => e.dazedMs ?? 0) }));
  console.log(w, JSON.stringify(facts));
  // Two rams two blocks off: a plain one and a dazed one (dazedMs long so it stays dazed through the shot).
  await page.evaluate(() => {
    const st = window.__ph3d.api.state;
    const r = st.run;
    const p = r.player;
    const foe = (id, kind, dx, dy, elder) => ({ id, kind, mimic: false, hp: 99, maxHp: elder ? 160 : 99, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: 99999, path: [], repathMs: 99999, awake: true, ...(elder ? { elder: true } : {}) });
    st.run = { ...r, enemies: [foe(9001, 'tomb_ram', -44, -64, false), { ...foe(9002, 'tomb_ram', 44, -64, false), dazedMs: 60000 }] };
  });
  await page.waitForTimeout(1200);
  console.log(w, JSON.stringify(await page.evaluate(() => window.__ph3d.api.state.run.enemies.map((e) => [e.id, e.dazedMs ?? 0]))));
  await page.screenshot({ path: `${out}/${w}-dazed.png` });
  await ctx.close();
}
console.log('errors', errors.slice(0, 6).join(' | ').slice(0, 600));
await browser.close();
