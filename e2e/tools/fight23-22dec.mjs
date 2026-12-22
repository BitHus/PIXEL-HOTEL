// C2 + C3 look (22 Dec): the crypt's fight as seen on a phone: arrival, a sleeping pack, the wind-up circle, the three slashes, a pack of
// three, the four camera yaws, low hp, the four floor kinds of light. Same day = same crypt, so two runs compare. ONE headless browser.
// node e2e/tools/fight23-22dec.mjs <port> <outdir> [--pc]      (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5597';
const out = process.argv[3] ?? 'test-results/fight23-22dec';
const pc = process.argv.includes('--pc');
const [W, H] = pc ? [1280, 800] : [Number(process.env.W ?? 360), 780];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: pc ? 1 : 2, serviceWorkers: 'block' });
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
// DAY=n: play n days from now (another crypt, another twist of the day: 'Dark floor' looks much darker than a plain day).
const day = Number(process.env.DAY ?? 0);
if (day) await ctx.addInitScript((ms) => { const R = Date; const now = R.now.bind(R); window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [now() + ms])); } static now() { return now() + ms; } }; }, day * 86400000);
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /THREE|shader/i.test(m.text())) && errors.push(m.text()));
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
await page.waitForTimeout(1500);
const S = (n) => page.screenshot({ path: `${out}/${W}-${n}.png` });
const calls = async (n) => console.log(n, JSON.stringify(await page.evaluate(() => { const i = window.__ph3d.stage.renderer.info.render; return { calls: i.calls, tris: i.triangles }; })));
/** foes: [kind, dx, dy, hp]; asleep = one pack of a room you are not in. The player starts where the run put them. */
const stage = (foes, o = {}) => page.evaluate(({ foes, o }) => {
  const st = window.__ph3d.api.state;
  const r = st.run;
  window.__home ??= { x: r.player.x, y: r.player.y };
  const p = { ...r.player, hp: o.hp ?? 400, maxHp: o.maxHp ?? 400, potions: o.potions ?? 0, food: o.food ?? [], ...window.__home, path: [] };
  const base = (window.__n = (window.__n ?? 9000) + 20);
  const enemies = foes.map(([kind, dx, dy, hp], i) => ({ id: base + i, kind, mimic: false, hp, maxHp: o.max ?? hp, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: o.cd ?? 99999, path: [], repathMs: 0, awake: !o.asleep }));
  const c = Math.floor(p.x / 32), row = Math.floor(p.y / 32);
  const far = r.map.rooms.findIndex((q) => !(c >= q.x && c < q.x + q.w && row >= q.y && row < q.y + q.h));
  st.run = { ...r, player: p, enemies, packs: o.asleep ? [{ room: far, ids: enemies.map((e) => e.id) }] : [] };
}, { foes, o });
await S('00-arrive');
console.log('twist', await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.run?.daily)));
await page.waitForTimeout(9000); // the arrival lines fold (old) and toasts pass
await stage([['skeleton', 60, 8, 12], ['slime', 20, 52, 8], ['twin_ooze', -50, 34, 12], ['bat', -10, -50, 6]], { asleep: true });
await page.waitForTimeout(1900);
await S('01-asleep');
await calls('asleep');
await stage([['skeleton', 40, 0, 12], ['slime', 20, 36, 8]], { cd: 700 });
await page.waitForTimeout(1250);
await S('02-windup');
await calls('windup');
await stage([['skeleton', 34, 0, 300], ['slime', 28, 26, 300]]);
await page.waitForTimeout(900);
const atk = page.locator('.fb3d-crypt .fb3d-attack');
await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
for (const step of [1, 2, 3]) {
  await page.waitForFunction((s) => window.__ph3d.api.state.run?.player.combo?.step === s, step, { timeout: 5000, polling: 'raf' }).catch(() => console.log('no step', step));
  await page.waitForTimeout(25);
  await S(`1${step}-slash${step}`);
}
await calls('slash');
await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
await page.waitForTimeout(500);
await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
await page.waitForTimeout(80);
await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
await stage([['skeleton', 70, 20, 12], ['bat', 10, 60, 6], ['twin_ooze', -60, 30, 12], ['ash_bowman', 90, 90, 12]], { hp: 7, maxHp: 30, potions: 2 });
await page.waitForTimeout(1100);
await S('20-low-hp-pack');
await calls('pack');
// No two controls within 8 px of each other, nothing over the hp bar.
console.log('rects', JSON.stringify(await page.evaluate(() => {
  const sel = { attack: '.fb3d-crypt .fb3d-attack', roll: '.fb3d-crypt .fb3d-dodge', potion: '.run3d-crypt .potion-btn', food: '.run3d-crypt .food-btn', hp: '.crypt3d-hp', line: '.crypt3d-floor-head' };
  const r = {};
  for (const [k, s] of Object.entries(sel)) { const b = document.querySelector(s)?.getBoundingClientRect(); if (b && b.width) r[k] = b; }
  document.querySelectorAll('button').forEach((b, i) => { const q = b.getBoundingClientRect(); if (q.width && b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !Object.values(r).some((x) => x.x === q.x && x.y === q.y)) r[`${b.className.split(' ')[0] || 'btn'}${i}`] = q; });
  const bad = [], ks = Object.keys(r);
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const a = r[ks[i]], b = r[ks[j]]; const gap = Math.max(a.x - b.right, b.x - a.right, a.y - b.bottom, b.y - a.bottom); if (gap < 8) bad.push(`${ks[i]}/${ks[j]} ${Math.round(gap)}`); }
  return { sizes: Object.fromEntries(ks.map((k) => [k, `${Math.round(r[k].width)}x${Math.round(r[k].height)}`])), bad };
})));
for (const yaw of [0, 90, 180, 270]) {
  if (yaw !== 0) {
    await page.keyboard.down('c');
    await page.waitForTimeout(900);
    await page.keyboard.up('c');
    await page.waitForTimeout(500);
  }
  await stage([['skeleton', 44, 6, 12], ['slime', -30, 34, 8], ['bat', 4, -50, 6]], { cd: 650 });
  await page.waitForTimeout(1200);
  await S(`3-yaw${yaw}`);
}
// The sword alone: one foe on each side in turn, the slash of each step.
let step = 0;
for (const [dx, dy] of [[36, 0], [0, 36], [-36, 0], [0, -36]]) {
  await stage([['skeleton', dx, dy, 300]]);
  await page.waitForTimeout(700);
  await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  const want = (step++ % 3) + 1;
  await page.waitForFunction((s) => window.__ph3d.api.state.run?.player.combo?.step === s, want, { timeout: 5000, polling: 'raf' }).catch(() => {});
  await page.waitForTimeout(40);
  await S(`5-side${step}-step${want}`);
  await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
}
await stage([['bone_king', 60, 10, 60], ['slime', -40, 30, 8]], { cd: 900 });
await page.waitForTimeout(1500);
await S('6-boss');
await calls('boss');
// No enemy at all: a press into nothing.
await stage([]);
await page.waitForTimeout(2600);
await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
await page.waitForTimeout(120);
await S('40-miss');
await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
console.log('errors', errors.length, [...new Set(errors)].slice(0, 6).join(' | ').slice(0, 1500));
await browser.close();
