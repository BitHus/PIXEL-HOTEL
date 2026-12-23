// DEV: readable bosses + the stop point at 360 x 780: the king's hammer, slam and rain wind-ups and his opening, the warden's, and the two cards.
// Usage: PORT=5891 OUT=<dir> node e2e/tools/bosses-23dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5891';
const OUT = process.env.OUT ?? 'test-results/bosses';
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
const patch = (fn, arg) => page.evaluate(([src, a]) => { const { api } = window.__ph3d; const r = structuredClone(api.state.run); new Function('r', 'a', src)(r, a); api.state = { ...api.state, run: r }; }, [fn, arg]);
// ---- the crypt: the Bone King's floor stand-in: a big room of floor 1 with only him in it
await page.evaluate(async () => {
  const { api, crypt } = window.__ph3d;
  const run = await api.dungeonStart();
  if (!run) throw new Error('no crypt run');
  delete run.runes; delete run.packs;
  run.player.maxHp = run.player.hp = 400;
  const p = run.player;
  run.enemies = [{ ...run.enemies[0], id: 901, kind: 'bone_king', x: p.x + 40, y: p.y, hp: 60, maxHp: 60, windupMs: 0, cooldownMs: 3000, path: [], repathMs: 0 }];
  run.traps = undefined;
  api.state = { ...api.state, run };
  await crypt.enter(run, false);
});
await page.waitForTimeout(3500);
const king = async (n, src) => {
  await patch(`const e=r.enemies[0]; const p=r.player; p.x=r.map.spawn.x; p.y=r.map.spawn.y; e.x=p.x+36; e.y=p.y; e.staggerMs=undefined; e.cooldownMs=0; ${src}`);
  await page.waitForFunction(() => window.__ph3d.api.state.run?.enemies[0]?.windupMs > 0, null, { timeout: 15000 });
  await page.waitForTimeout(650);
  await shot(`king-${n}-windup`);
  // Step aside in one jump: the blow misses.
  await patch(`const e=r.enemies[0]; r.player.x=e.x-80; r.player.y=e.y;`);
  await page.waitForFunction(() => (window.__ph3d.api.state.run?.enemies[0]?.staggerMs ?? 0) > 0, null, { timeout: 5000 }).catch(() => console.log(n, 'no opening'));
  await page.waitForTimeout(500);
  await shot(`king-${n}-open`);
};
await king('hammer', '');
await king('slam', `e.hp=38; e.boss={phase:2,n:0,staggerMs:0,off:['pauldron_l','pauldron_r']}; e.windupMs=0;`);
await king('rain', `e.hp=18; e.boss={phase:3,n:0,staggerMs:0,off:['pauldron_l','pauldron_r','breastplate','belt']}; e.windupMs=0;`);
await patch(`r.enemies=[]; r.player.hp=18; r.player.maxHp=30; r.floor=2; r.bag={slots:[{kind:'material',id:'bone',qty:4},{kind:'material',id:'crystal',qty:1}],gold:0,gems:15}; r.status='exit_choice';`);
await page.waitForSelector('.exit-buttons', { timeout: 20000 });
await page.waitForTimeout(500);
await shot('card-crypt');
console.log(await page.locator('.run-panel').innerText());
await page.locator('.exit-buttons .confirm-yes').tap();
await page.waitForSelector('.run-left', { timeout: 20000 });
await page.locator('.run-left .confirm-yes').tap();
await page.waitForTimeout(6000);
// ---- the mine: depth 5
await page.reload();
await page.waitForFunction(() => window.__ph3d?.mine, null, { timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(async (d) => {
  const { api, mine } = window.__ph3d;
  const p = api.state.player;
  api.state = { ...api.state, player: { ...p, level: 9, gear: [...p.gear, 'pickaxe'], mineDepth: 7 } };
  void mine.askEnter();
}, 5);
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(900);
  for (const sel of ['.confirm-take', 'button:has-text("Take it")', '.mine-lift-btn[data-depth="4"]', '.confirm-yes']) { const l = page.locator(sel).first(); if (await l.count()) { await l.dispatchEvent('click'); break; } }
  if (await page.evaluate(() => window.__ph3d.mine.active)) break;
}
await page.waitForTimeout(3500);
const card = async (n) => { await page.waitForSelector('.run-panel', { timeout: 20000 }); await page.waitForTimeout(500); await shot(n); console.log(await page.locator('.run-panel').innerText()); };
await patch(`r.enemies=[]; r.floor=4; r.bag={slots:[{kind:'material',id:'iron_ore',qty:7},{kind:'material',id:'coal',qty:3}],gold:0,gems:6}; r.player.hp=14; r.status='exit_choice';`);
await card('card-mine');
await page.locator('.shaft-btn').first().tap();
await page.waitForTimeout(4000);
console.log('floor', await page.evaluate(() => [window.__ph3d.api.state.run.floor, window.__ph3d.api.state.run.dig.guardian]));
await patch(`const g=r.dig.guardian.id; const e=r.enemies.find((x)=>x.id===g); r.enemies=[e]; r.player.maxHp=r.player.hp=300; e.x=r.player.x+30; e.y=r.player.y; e.cooldownMs=0; e.windupMs=0;`);
await page.waitForFunction(() => window.__ph3d.api.state.run?.enemies[0]?.windupMs > 0, null, { timeout: 15000 });
await page.waitForTimeout(650);
await shot('warden-windup');
await patch(`const e=r.enemies[0]; r.player.x=e.x-60; r.player.y=e.y;`);
await page.waitForTimeout(900);
await shot('warden-open');
console.log('warden', await page.evaluate(() => window.__ph3d.api.state.run.enemies[0].staggerMs));
await browser.close();
