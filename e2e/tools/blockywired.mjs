// Blocky characters and mobs wired in (coder, 30 Nov): shots of the char maker, tavern, Avatar panel, crypt and mine at 360x780 and 1280x800.
// Usage: node e2e/tools/blockywired.mjs <port> <outdir>   (dev server: npm run dev -w client -- --port <port>; chromium from PW_CHROME)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5201';
const out = process.argv[3] ?? 'test-results/bw';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const exe = process.env.PW_CHROME;

const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  await S('01-charmaker');
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(4000);
  await S('02-tavern');
  // Avatar panel: tap the player chip.
  await click('#ui button[aria-label^="Avatar"], #ui .player-chip, #ui [aria-label*="avatar" i]');
  await S('03-avatar');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const mine = process.env.MODE === 'mine';
  if (mine) { await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; }); await page.evaluate(() => { void window.__ph3d.mine.askEnter(); }); } else
  // Crypt.
  await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(3000);
  // Spawn extra enemies near the avatar so every kind is seen (the run state is the plain object in api.state.run).
  await page.evaluate((kinds) => {
    const run = window.__ph3d.api.state.run;
    const p = run.player; p.hp = p.maxHp = 999;
    kinds.forEach(([kind, mimic], i) => {
      const a = (i / kinds.length) * Math.PI * 2;
      run.enemies.push({ id: 900 + i, kind, mimic, hp: 20, maxHp: 20, x: p.x + Math.cos(a) * 70, y: p.y + Math.sin(a) * 70, windupMs: 0, cooldownMs: 0, path: [], repathMs: 0 });
    });
  }, mine ? [['slime', false], ['bat', false]] : [['slime', false], ['skeleton', false], ['bat', false], ['skeleton', true], ['bone_king', false]]);
  await page.waitForTimeout(600);
  // Walk toward enemies: aim the avatar at the nearest one.
  for (let i = 0; i < 1; i++) {
    await page.evaluate(async () => {
      const api = window.__ph3d.api;
      const r = await api.getRun();
      const run = r?.run ?? r;
      const es = (run?.enemies ?? []).filter((e) => e.hp > 0);
      if (!es.length) return;
      const p = run.player; p.hp = p.maxHp = 999;
      es.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      await api.dungeonInput({ t: 'click_point', x: es[0].x, y: es[0].y });
    });
    await page.waitForTimeout(1000);
  }
  await S('04-crypt');
  await page.waitForTimeout(900);
  await S('04b-crypt');
  await page.evaluate(() => window.__ph3d.crypt.abandon?.());
  console.log(name, 'errors:', errors.length, errors.slice(0, 5).join(' | '));
  await ctx.close();
}
await browser.close();
