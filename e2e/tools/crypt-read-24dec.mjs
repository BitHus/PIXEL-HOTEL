// CAN YOU READ THE FIGHT (24 Dec): the same crypt, the same room and the same four foes round your doll, frame by frame at 360x780, so two
// builds can be laid side by side. The run clock is stepped by hand (the api's advance is gated), the rolls and the day are fixed.
// node e2e/tools/crypt-read-24dec.mjs <port> <outdir> [--pc] [--room=N] [--seed=N] [--yaw=0..3] [--dark] [--set=four|late|king|crowd] [--still] [--oldcrowd]
// --still: the doll does not hit back. --oldcrowd: the build without spacing.ts (foes stand in each other), for a before picture.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5871';
const out = process.argv[3] ?? 'test-results/crypt-read';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const pc = process.argv.includes('--pc');
const [W, H] = pc ? [1280, 800] : [360, 780];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript((seed) => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  let a = seed >>> 0;
  Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}, Number(arg('seed', 7)));
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /THREE|shader/i.test(m.text())) && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
if (process.argv.includes('--oldcrowd')) await page.route('**/dungeon/spacing.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const spreadFoes = () => {}; export const leapSpotFree = () => true; export const foeGapPx = () => 0;' }));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
for (let i = 0; i < 2; i++) { await page.waitForTimeout(900); const y = page.locator('[data-run="random"], .confirm-yes').first(); if (await y.count()) await y.dispatchEvent('click'); }
await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
await page.waitForTimeout(1200);
// Another floor under the same run (fixed seed), so every build shows the same stones.
const floorSeed = Number(arg('floorseed', 12)), floorN = Number(arg('floor', 1));
const got = await page.evaluate(async ({ seed, n, root, dark }) => {
  const { generateFloor } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/generate.ts`);
  const st = window.__ph3d.api.state, r = st.run, plan = generateFloor(seed, n, r.round);
  const s = plan.map.rooms[0];
  st.run = { ...r, daily: dark ? { day: 1, twist: 'dark_floor' } : undefined, seed, floor: n, map: { ...plan.map, n: 90 + n }, chests: plan.chests, enemies: [], drops: [], packs: [], smash: undefined, traps: undefined, landmark: undefined, shrine: undefined, player: { ...r.player, hp: 400, maxHp: 400, path: [], x: (s.x + s.w / 2) * 32, y: (s.y + s.h / 2) * 32 } };
  // The gate on the clock: only what the tool hands out goes into the run.
  const api = window.__ph3d.api, adv = api.dungeonAdvance.bind(api);
  window.__ms = Infinity;
  api.dungeonAdvance = (ms) => { const t = Math.min(ms, window.__ms); window.__ms -= t; return t > 0 ? adv(t) : Promise.resolve(null); };
  return plan.map.rooms.map((q, i) => [i, plan.map.roomInfo?.[i]?.theme, q.w, q.h]);
}, { seed: floorSeed, n: floorN, root: process.cwd().replaceAll('\\', '/'), dark: process.argv.includes('--dark') });
console.log('rooms', JSON.stringify(got));
await page.waitForTimeout(1200);
const put = (room, foes, windups) => page.evaluate(({ room, foes, windups }) => {
  const st = window.__ph3d.api.state, r = st.run, m = r.map, q = m.rooms[room];
  let best = null, bd = 1e9;
  const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => `${d.c},${d.r}`));
  for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) {
    if (m.blocks[y * m.cols + x] !== 'floor' || solid.has(`${x},${y}`)) continue;
    const d = Math.hypot(x - q.x - q.w / 2 + 0.5, y - q.y - q.h / 2 + 0.5);
    if (d < bd) { bd = d; best = { x: (x + 0.5) * 32, y: (y + 0.5) * 32 }; }
  }
  const p = { ...r.player, hp: 400, maxHp: 400, ...best, path: [] };
  const base = (window.__n = (window.__n ?? 9000) + 20);
  st.run = { ...r, player: p, packs: [], traps: undefined, foeMoves: true, fight2: true, enemies: foes.map(([kind, dx, dy], i) => ({ id: base + i, kind: kind === 'mimic' ? 'skeleton' : kind, mimic: kind === 'mimic', hp: 90, maxHp: 90, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: windups?.[i] ?? 300 + i * 500, path: [], repathMs: 0, awake: true })) };
}, { room, foes, windups });
const state = () => page.evaluate(() => { const r = window.__ph3d.api.state.run; const p = r.player; return r.enemies.map((e) => `${e.mimic ? 'mimic' : e.kind}${e.windupMs > 0 || e.move ? `*${e.windupMs}` : ''}@${Math.round(e.x - p.x)},${Math.round(e.y - p.y)}`).join(' '); });
const FOES = { four: [['slime', -44, 14], ['bat', 6, 40], ['skeleton', 40, -8], ['mimic', -8, -42]], late: [['twin_ooze', -40, 10], ['bell_keeper', 40, -6], ['ash_bowman', 6, -60], ['tomb_ram', 0, 54]], king: [['bone_king', 40, -30], ['lid_warden', -40, 20], ['wickling', 0, 60]], crowd: [['skeleton', 66, -6], ['slime', 74, 4], ['mimic', 82, -2], ['skeleton', 90, 6], ['twin_ooze', 80, 12]] };
const room = Number(arg('room', 1));
for (let i = 0; i < Number(arg('yaw', 0)); i++) { await page.evaluate(() => window.__ph3d.crypt.turn(1)); await page.waitForTimeout(500); }
const log = [];
const atk = page.locator('.fb3d-crypt .fb3d-attack');
const set = arg('set', 'four');
await put(room, FOES[set]);
await page.waitForTimeout(900);
// The film: 200 ms of run time per frame, the attack button held as a player does.
if (!process.argv.includes('--still')) await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
const n = Number(arg('frames', 12));
for (let i = 0; i < n; i++) {
  await page.evaluate(() => { window.__ms = 200; });
  await page.waitForTimeout(210);
  const f = `${out}/f${String(i).padStart(2, '0')}.png`;
  await page.screenshot({ path: f });
  log.push(`${i} ${await state()}`);
}
await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
if (process.argv.includes('--near')) console.log(await page.evaluate(() => {
  const c = window.__ph3d.crypt, p = window.__ph3d.api.state.run.player, l = [];
  c.scene.traverseVisible((o) => {
    if (!o.material || o.isInstancedMesh && !o.count) return;
    const e = o.matrixWorld.elements, m = [o.material].flat()[0];
    if (m.transparent && (Math.hypot(e[12] - p.x / 32, e[14] - p.y / 32) < 1.3 || o.isPoints || o.isInstancedMesh)) l.push([o.type, o.name, o.parent?.name, o.parent?.parent?.name, m.type, m.color?.getHexString(), m.opacity, o.geometry?.type, e[13].toFixed(2)].join('/'));
  });
  return l.join('\n');
}));
writeFileSync(`${out}/log.txt`, log.join('\n'));
console.log(log.join('\n'));
console.log('info', JSON.stringify(await page.evaluate(() => { const i = window.__ph3d.stage.renderer.info.render; return { calls: i.calls, tris: i.triangles }; })));
console.log('errors', errors.length, errors.slice(0, 5).join(' | ').slice(0, 1500));
await browser.close();
