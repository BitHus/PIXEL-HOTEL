// SET PAIRS (26 Dec): each pair of the crypt as you meet it: from the door, awake, and the answer. Real floors of a real run, 360x780.
// node e2e/tools/crypt-duos-26dec.mjs <port> <outdir> [--only=shield,bell] [--yaw=0..3]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '4883';
const out = process.argv[3] ?? 'test-results/crypt-duos';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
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
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
for (let i = 0; i < 2; i++) { await page.waitForTimeout(900); const y = page.locator('[data-run="random"], .confirm-yes').first(); if (await y.count()) await y.dispatchEvent('click'); }
await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
await page.waitForTimeout(1200);
console.log('real run: duos', await page.evaluate(() => JSON.stringify([window.__ph3d.api.state.run.duos, window.__ph3d.api.state.run.packs])));
for (let i = 0; i < Number(arg('yaw', 0)); i++) { await page.evaluate(() => window.__ph3d.crypt.turn(1)); await page.waitForTimeout(500); }
const root = process.cwd().replaceAll('\\', '/');
const FLOOR = { dive: 1, cover: 1, shield: 2, bell: 2, ram: 2 };
let n = 60;
for (const duo of arg('only', 'cover,dive,shield,bell,ram').split(',')) {
  const got = await page.evaluate(async ({ duo, floor, root, n }) => {
    const at = (f) => import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/${f}.ts`);
    const { newRun } = await at('run'); const { step } = await at('step'); const { blockDistances } = await at('layoutCommon');
    const st = window.__ph3d.api.state, r0 = st.run;
    for (let seed = 1; seed < 80; seed++) {
      let r = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, dodge: true, mobs: true, life: true, elders: true, fight2: true, foeMoves: true, mobs2: true, duos: true });
      while (r.floor < floor) r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, Math.random);
      const p = r.packs.find((x) => x.duo === duo);
      if (!p) continue;
      const m = r.map, rc = m.rooms[p.room], C = m.cols;
      if (rc.w * rc.h > 64) continue;
      const s = blockDistances(m, Math.floor(m.spawn.x / 32), Math.floor(m.spawn.y / 32));
      // Back along the way in from the room's first block.
      let best = -1;
      for (let y = rc.y; y < rc.y + rc.h; y++) for (let x = rc.x; x < rc.x + rc.w; x++) { const i = y * C + x; if (s[i] >= 0 && (best < 0 || s[i] < s[best])) best = i; }
      let i = best;
      for (let k = 0; k < 1 && s[i] > 0; k++) i = [i - 1, i + 1, i - C, i + C].find((j) => s[j] === s[i] - 1);
      window.__ph3d.api.state.run = { ...r, map: { ...m, n: n }, traps: undefined, player: { ...r0.player, hp: 200, maxHp: 200, path: [], targetEnemyId: null, attackReadyAt: 0, dodgeReadyAt: 0, x: (i % C + 0.5) * 32, y: (Math.floor(i / C) + 0.5) * 32 } };
      window.__pack = p.ids;
      return { seed, ids: p.ids, kinds: p.ids.map((id) => r.enemies.find((e) => e.id === id).kind), size: [rc.w, rc.h], in: { x: (best % C + 0.5) * 32, y: (Math.floor(best / C) + 0.5) * 32 } };
    }
    return null;
  }, { duo, floor: FLOOR[duo], root, n: n++ });
  console.log(duo, JSON.stringify(got));
  if (!got) continue;
  const shot = async (k) => {
    await page.screenshot({ path: `${out}/${duo}-${k}.png` });
    console.log(' ', k, await page.evaluate(() => { const r = window.__ph3d.api.state.run, p = r.player; return `hp ${p.hp} ` + window.__pack.map((id) => { const e = r.enemies.find((x) => x.id === id); const v = e && window.__ph3d.crypt.scene && window.__ph3d.crypt.camera; const q = v ? new v.position.constructor(e.x / 32, 0.6, e.y / 32).project(v) : null; return e ? `${q ? Math.round((q.x + 1) * 180) + 'px ' : ''}${e.kind}${e.windupMs > 0 ? '*' : ''}@${Math.round(e.x - p.x)},${Math.round(e.y - p.y)}` : 'gone'; }).join(' '); }));
  };
  await page.waitForTimeout(2600);
  await shot(0);
  await page.evaluate((id) => window.__ph3d.api.dungeonInput({ t: 'attack', id, hold: true }), got.ids[1]);
  for (let k = 1; k < 8; k++) { await page.waitForTimeout(550); await shot(k); }
}
console.log('errors', errors.length, errors.slice(0, 5).join(' | ').slice(0, 1200));
await browser.close();
