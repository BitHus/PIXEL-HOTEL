// C-C 19 Dec D short look: the RANGED ELDERS (Cinder Elder = Ash Bowman, Watcher Elder = Laser Sentinel) in an Elder crypt run, with
// their NAME over the bar, next to a plain bowman, at 412x915 and 360x780. node e2e/tools/crypt-elders-19dec-d.mjs <port> [outdir]
// (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5471';
const out = process.argv[3] ?? 'docs/art-sheets/crypt-elders-19dec-d';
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
  // The Bone King felled once (the Book kill count): the Elder crypt opens.
  await page.evaluate(() => {
    const st = window.__ph3d.api.state;
    st.player = { ...st.player, seen: { ...st.player.seen, 'enemy:bone_king': { count: 1, firstSeenAt: 1 } }, wallet: { ...st.player.wallet, gems: 500 } };
  });
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(1200);
  const tier = page.locator('[data-run="elders"]').first();
  const hasTier = (await tier.count()) > 0;
  if (hasTier) await tier.dispatchEvent('click');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${w}-door.png` });
  for (let i = 0; i < 2; i++) {
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(1500);
  const facts = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    return { hasRun: !!r, elders: r?.elders, tier: r?.elderTier, elderFoes: r?.enemies.filter((e) => e.elder).length, foes: r?.enemies.length };
  });
  console.log(w, 'tier toggle', hasTier, JSON.stringify(facts));
  // Three foes near the avatar: a hurt Cinder Elder (bowman), a Watcher Elder (sentinel) and a plain bowman (no name).
  await page.evaluate(() => {
    const st = window.__ph3d.api.state;
    const r = st.run;
    const p = r.player;
    const foe = (id, kind, dx, dy, elder, hp, maxHp) => ({ id, kind, mimic: false, hp, maxHp, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: 99999, path: [], repathMs: 99999, awake: true, ...(elder ? { elder: true } : {}) });
    st.run = { ...r, enemies: [foe(9001, 'ash_bowman', -48, -70, true, 9, 12), foe(9002, 'laser_sentinel', 48, -70, true, 20, 20), foe(9003, 'ash_bowman', 0, -130, false, 6, 8)] };
  });
  await page.waitForTimeout(1200);
  const seen = await page.evaluate(() => window.__ph3d.api.state.run?.enemies.map((e) => `${e.kind}${e.elder ? '*' : ''}`).join(','));
  console.log(w, 'foes', seen);
  await page.screenshot({ path: `${out}/${w}-ranged-names.png` });
  await ctx.close();
}
console.log('errors', errors.slice(0, 6).join(' | ').slice(0, 600));
await browser.close();
