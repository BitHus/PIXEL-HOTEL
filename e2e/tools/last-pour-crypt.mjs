// DEV: The Last Pour in the real crypt at 360 x 780, next to the Bone King on the same spot; his moves, his hoops falling, his end.
// Usage: PORT=5877 OUT=<dir> node e2e/tools/last-pour-crypt.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const { PORT = '5877', OUT = 'test-results/last-pour-crypt' } = process.env;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0`, { timeout: 120000 });
const name = page.locator('input[type="text"], input:not([type])').first();
await name.waitFor({ timeout: 120000 }).catch(() => {});
if (await name.count()) await name.fill('Tess');
for (const t of ['Next: your room', 'Open my tavern']) { const b = page.locator(`button:has-text("${t}")`).first(); if (await b.count()) await b.dispatchEvent('click'); await page.waitForTimeout(900); }
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const patch = (src, a) => page.evaluate(([s, x]) => { const { api } = window.__ph3d; const r = structuredClone(api.state.run); new Function('r', 'a', s)(r, x); api.state = { ...api.state, run: r }; }, [src, a]);
// Seeds per look, asked from the game's own rule.
const seeds = await page.evaluate(async () => {
  const { bossLookOf } = await import('/src/three/crypt/bossLook.ts');
  const out = {};
  for (let i = 1; i < 400; i++) { const l = bossLookOf({ seed: i }); out[l.kind === 'bone_king' ? 'king' : l.finish] ??= i; }
  return out;
});
console.log(seeds);
await page.evaluate(async (seed) => {
  const { api, crypt } = window.__ph3d;
  const run = await api.dungeonStart();
  if (!run) throw new Error('no crypt run');
  delete run.runes; delete run.packs;
  run.seed = seed;
  run.player.maxHp = run.player.hp = 400;
  const p = run.player;
  run.enemies = [{ ...run.enemies[0], id: 901, kind: 'bone_king', x: p.x + 40, y: p.y, hp: 60, maxHp: 60, windupMs: 0, cooldownMs: 9000, path: [], repathMs: 0 }];
  run.traps = undefined;
  api.state = { ...api.state, run };
  await crypt.enter(run, false);
}, seeds.oak);
await page.waitForTimeout(6500); // the hint line goes
let id = 901;
// A new boss with a fresh id on the same spot, so the model is built for that seed.
const stand = async (seed, extra = '') => {
  id++;
  await patch(`const e=r.enemies[0]; r.seed=a.seed; e.id=a.id; r.player.hp=400; r.player.x=r.map.spawn.x+22; r.player.y=r.map.spawn.y+30; e.x=r.map.spawn.x-14; e.y=r.map.spawn.y-14; e.hp=60; delete e.boss; delete e.staggerMs; e.windupMs=0; e.cooldownMs=9000; ${extra}`, { seed, id });
};
for (const n of ['king', 'oak', 'claret', 'patina', 'reserve']) {
  await stand(seeds[n]);
  await page.waitForTimeout(2600); // the one before has fallen and gone
  await shot(`stand-${n}`);
}
const move = async (n, src) => {
  await stand(seeds.oak);
  await page.waitForTimeout(2600);
  await patch(`const e=r.enemies[0]; e.cooldownMs=0; e.x=r.player.x-34; e.y=r.player.y-34; ${src}`);
  await page.waitForFunction(() => window.__ph3d.api.state.run?.enemies[0]?.windupMs > 0, null, { timeout: 15000 }).catch(() => console.log(n, 'no wind-up'));
  await page.waitForTimeout(500);
  await shot(`${n}-up`);
  await page.waitForFunction(() => !(window.__ph3d.api.state.run?.enemies[0]?.windupMs > 0), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(90);
  await shot(`${n}-hit`);
};
await move('melee', '');
await move('slam', `e.hp=38; e.boss={phase:2,n:0,staggerMs:0,off:['pauldron_l','pauldron_r']};`);
await move('rain', `e.hp=18; e.boss={phase:3,n:0,staggerMs:0,off:['pauldron_l','pauldron_r','breastplate','belt']};`);
// The real hits: into phase 2, phase 3, then the end.
await stand(seeds.oak);
await page.waitForTimeout(2600);
await patch(`const e=r.enemies[0]; r.player.attackMin=r.player.attackMax=11; e.x=r.player.x-22; e.y=r.player.y-22;`);
await page.waitForTimeout(400);
for (const n of ['phase2', 'phase3', 'end']) {
  const before = await page.evaluate(() => window.__ph3d.api.state.run.enemies[0]?.hp ?? 0);
  for (let i = 0; i < 25; i++) {
    await page.touchscreen.tap(314, 638);
    await page.waitForTimeout(160);
    const now = await page.evaluate(() => { const e = window.__ph3d.api.state.run?.enemies[0]; return e ? e.hp / e.maxHp : 0; });
    if (now <= { phase2: 0.66, phase3: 0.33, end: 0 }[n]) break;
  }
  await page.waitForTimeout(350);
  await shot(`${n}-a`);
  await page.waitForTimeout(700);
  await shot(`${n}-b`);
  console.log(n, before, await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.run?.enemies[0]?.boss ?? null)));
  await patch(`const e=r.enemies[0]; if (e) { e.cooldownMs=9000; if (e.boss) e.boss.staggerMs=4000; }`);
}
await browser.close();
