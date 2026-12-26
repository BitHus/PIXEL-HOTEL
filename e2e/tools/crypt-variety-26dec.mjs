// EVERY RUN DIFFERENT (26 Dec): the crypt's floor shapes, moods and find rooms on real floors of real runs, 360x780.
// node e2e/tools/crypt-variety-26dec.mjs <port> <outdir> [--only=hall,ring] [--yaw=0..3]
// Each case walks to a telling spot; `mood`, `shape` and `find` pick the first seed that has it. Prints the entry line and draw calls.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '4883';
const out = process.argv[3] ?? 'test-results/crypt-variety';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
mkdirSync(out, { recursive: true });
const CASES = {
  hall: { shape: 'hall', mood: 'fallen_halls' }, bridge: { shape: 'bridge', mood: 'drowned_ossuary' }, ring: { shape: 'ring', mood: 'crystal_vein' },
  winding: { shape: 'winding', mood: 'glowcap_hollow' }, chambers: { shape: 'chambers', mood: 'candle_vigil' }, ember: { shape: 'bridge', mood: 'bone_hall', floor: 2 },
  frost: { shape: 'hall', mood: 'frost_vault' }, plain: { shape: 'rooms', mood: 'old_crypt' }, darkgap: { shape: 'ring', mood: 'fallen_halls' }, flood: { shape: 'hall', mood: 'drowned_ossuary' },
  hoard: { find: 'hoard' }, camp: { find: 'camp' }, well: { find: 'well' }, locked: { find: 'locked' },
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: Number(arg('w', 360)), height: Number(arg('h', 780)) }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /shader/i.test(m.text())) && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
await page.waitForTimeout(1500);
console.log('sword held:', await page.evaluate(async () => { const a = window.__ph3d.api; await a.forge('basic_sword'); return a.holdTool('weapon'); }) !== null); // the crypt asks for the sword in the hand
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
for (let i = 0; i < 2; i++) { await page.waitForTimeout(900); const y = page.locator('[data-run="random"], .confirm-yes').first(); if (await y.count()) await y.dispatchEvent('click'); }
await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
await page.waitForTimeout(1300);
await page.screenshot({ path: `${out}/arrival.png` });
console.log('real run:', await page.evaluate(() => { const r = window.__ph3d.api.state.run; return JSON.stringify([r.varied, r.map.shape, r.map.find, r.seed]); }));
for (let i = 0; i < Number(arg('yaw', 0)); i++) { await page.evaluate(() => window.__ph3d.crypt.turn(1)); await page.waitForTimeout(500); }
const root = process.cwd().replaceAll('\\', '/');
let n = 60;
for (const [name, want] of Object.entries(CASES).filter(([k]) => arg('only', Object.keys(CASES).join(',')).split(',').includes(k))) {
  const got = await page.evaluate(async ({ want, root, n }) => {
    const at = (f) => import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/${f}.ts`);
    const { newRun } = await at('run'); const { step } = await at('step'); const { floorMoodOf } = await at('floorMood'); const { floorShapeOf } = await at('floorShapes'); const { floorFindOf } = await at('floorFinds');
    const r0 = window.__ph3d.api.state.run;
    for (let seed = 1; seed < 20000; seed++) for (const floor of [1, 2]) {
      if (want.shape && floorShapeOf(seed, floor) !== want.shape) continue;
      if (want.mood && floorMoodOf(seed, floor, true).id !== want.mood) continue;
      if (want.find && floorFindOf(seed, floor, 2) !== want.find) continue;
      let r = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, dodge: true, mobs: true, life: true, elders: true, fight2: true, foeMoves: true, mobs2: true, duos: true, moodRules: true, varied: true });
      while (r.floor < floor) r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, Math.random);
      const m = r.map, C = m.cols;
      // Where to stand: by the gap, in the middle of the piece, or at the edge of the find.
      const q = want.find ? m.rooms[m.find.room] : m.rooms[Math.min(m.rooms.length - 1, 2)];
      const mid = { c: q.x + q.w / 2, r: q.y + q.h / 2 };
      const pits = new Set(m.pits ?? []), solid = new Set(m.decor.filter((d) => d.solid).map((d) => d.r * C + d.c));
      let best = null, bd = 1e9;
      m.blocks.forEach((b, k) => { if (b !== 'floor' || solid.has(k)) return; const c = k % C, y = (k - c) / C; const near = pits.size ? [1, -1, C, -C].some((d) => pits.has(k + d)) : true; const off = Math.hypot(c + 0.5 - mid.c, y + 0.5 - mid.r), d = (want.find ? Math.abs(off - 2.6) : off) + (near ? 0 : 20); if (d < bd) (bd = d), (best = { c, r: y }); });
      window.__ph3d.api.state.run = { ...r, seed, map: { ...m, n }, traps: undefined, enemies: r.enemies.map((e) => ({ ...e, awake: undefined })), player: { ...r0.player, hp: 200, maxHp: 200, path: [], targetEnemyId: null, attackReadyAt: 0, dodgeReadyAt: 0, x: (best.c + 0.5) * 32, y: (best.r + 0.5) * 32 } };
      return { seed, floor, shape: m.shape, find: m.find, mood: floorMoodOf(seed, floor, true).id, rooms: m.rooms.length, pieces: m.decor.filter((d) => d.kind.startsWith('mood_')).length };
    }
    return null;
  }, { want, root, n: n++ });
  console.log(name, JSON.stringify(got));
  if (!got) continue;
  await page.waitForTimeout(4200);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('   ', await page.evaluate(() => { const g = window.__ph3d, r = g.api.state.run, U = 32, C = r.map.cols, seen = g.crypt.seen(); const near = r.enemies.filter((e) => Math.hypot(e.x - r.player.x, e.y - r.player.y) < 320); return JSON.stringify({ calls: g.crypt.calls(), hp: r.player.hp, seen: seen.size, foes: near.map((e) => [e.kind, Math.round(Math.hypot(e.x - r.player.x, e.y - r.player.y) / U), seen.has(Math.floor(e.y / U) * C + Math.floor(e.x / U)), r.map.blocks[Math.floor(e.y / U) * C + Math.floor(e.x / U)]].join(':')) }); }));
}
console.log('errors', errors.length, [...new Set(errors)].slice(0, 5).join(' | ').slice(0, 1500));
await browser.close();
