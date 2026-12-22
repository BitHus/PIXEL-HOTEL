// C1 'DE KLAP' short look (22 Dec): one combo against a skeleton and a slime in the crypt at 360x780: the honest danger circle, the three
// slash arcs (tick, tick, finisher), the push and the stagger, then the circle from four camera yaws. ONE headless browser (GPU d3d11).
// node e2e/tools/fight1-22dec.mjs <port> [outdir]      (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5493';
const out = process.argv[3] ?? 'test-results/fight1-22dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [W, H] of [[360, 780], [1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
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
  await page.waitForTimeout(1200);
  for (let i = 0; i < 2; i++) {
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${W}-${n}.png` });
  const facts = () => page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    return r ? { fight2: r.fight2, t: r.timeMs, combo: r.player.combo, hp: r.player.hp, foes: r.enemies.filter((e) => e.id >= 9000).map((e) => ({ id: e.id, hp: e.hp, d: Math.round(Math.hypot(e.x - r.player.x, e.y - r.player.y)), wind: e.windupMs, stag: e.staggerMs ?? 0 })) } : null;
  });
  /** A tough skeleton to the right and a slime beside it (both inside the finisher's cone), the others gone; the player cannot die. */
  const stage = (cooldownMs) => page.evaluate((cd) => {
    const st = window.__ph3d.api.state;
    const r = st.run;
    const p = { ...r.player, hp: 400, maxHp: 400 };
    const foe = (id, kind, dx, dy, hp) => ({ id, kind, mimic: false, hp, maxHp: hp, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: cd, path: [], repathMs: 0, awake: true });
    st.run = { ...r, player: p, enemies: [foe(9001, 'skeleton', 34, 0, 300), foe(9002, 'slime', 28, 26, 300)] };
  }, cooldownMs);
  console.log('start', JSON.stringify(await facts()));
  await S('00-arrive');

  // 1. The honest circle: both wind up at once (cooldown 0), shot mid wind-up.
  await stage(0);
  await page.waitForTimeout(450);
  await S('01-windup-circle');
  console.log('windup', JSON.stringify(await facts()));
  await page.waitForTimeout(700);
  await S('02-after-blow');

  // 2. One combo: hold the Attack disc; a shot right after each step lands (the arc shows 160 to 220 ms).
  await stage(99999);
  await page.waitForTimeout(300);
  const atk = page.locator('.fb3d-crypt .fb3d-attack');
  const bb = async (sel) => JSON.stringify(await page.locator(sel).first().boundingBox().catch(() => null));
  console.log(W, 'attack', await bb('.fb3d-crypt .fb3d-attack'), 'roll', await bb('.fb3d-crypt .fb3d-dodge'), 'leave', await bb('.run3d-crypt .run-leave'), 'potion', await bb('.run3d-crypt .potion-btn:not(.food-btn)'), 'food', await bb('.run3d-crypt .food-btn'));
  await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  for (const step of [1, 2, 3]) {
    await page.waitForFunction((s) => window.__ph3d.api.state.run?.player.combo?.step === s, step, { timeout: 5000, polling: 'raf' }).catch(() => console.log('no step', step));
    await S(`1${step}-combo-step${step}`);
    console.log('step', step, JSON.stringify(await facts()));
  }
  await page.waitForTimeout(250);
  await S('14-staggered');
  console.log('after finisher', JSON.stringify(await facts()));
  await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(600);

  // 3. Four camera yaws on the danger circle (a held C turns the view; the wind-up is staged again after each turn).
  for (const yaw of W < 700 ? [0, 90, 180, 270] : [0]) {
    if (yaw !== 0) {
      await page.keyboard.down('c');
      await page.waitForTimeout(900);
      await page.keyboard.up('c');
      await page.waitForTimeout(500);
    }
    await stage(0);
    await page.waitForTimeout(430);
    await S(`2-yaw${yaw}-circle`);
  }
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 6).join(' | ').slice(0, 800));
await browser.close();
