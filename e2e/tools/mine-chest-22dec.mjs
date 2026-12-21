// DEV: the mine chest (R21-CHEST-1c) at 360 x 780 and 1280 x 800: a real mine visit on a deep floor that has a vault, the avatar beside the
// cracked wall with one hit left; a real tap breaks it (the chest stands closed in its tier), a real tap on the chest opens it (the card),
// then its odds. Usage: PORT=5923 OUT=<dir> node e2e/tools/mine-chest-22dec.mjs   (dev server: npx vite --port 5923 in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5923';
const OUT = process.env.OUT ?? 'test-results/mine-chest';
const DEPTH = Number(process.env.DEPTH ?? 5);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const size of [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }]) {
  const page = await (await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, deviceScaleFactor: size.touch ? 2 : 1 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
  await page.waitForTimeout(3000);
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  const go = page.locator('button:has-text("Open my tavern")').first();
  if (await go.count()) await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/stuck-${size.w}.png` }); throw e; });
  await page.waitForTimeout(3000);
  const tag = `${size.w}`;
  const tap = (p) => (size.touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  // A level 8 miner; visits are started until the floor has a vault, then the avatar stands at the cracked wall (one hit left).
  const info = await page.evaluate(async (depth) => {
    const { api, mine } = window.__ph3d;
    const base = { ...api.state, player: { ...api.state.player, level: 8, xp: Math.max(api.state.player.xp, 6000), mineDeepest: 10, gear: [...new Set([...api.state.player.gear, 'basic_pickaxe', 'pickaxe'])] } };
    let run = null;
    let wall = -1;
    for (let i = 0; i < 60 && wall < 0; i++) {
      api.state = { ...base, run: null };
      run = await api.mineStart(depth);
      if (!run) throw new Error('no mine run');
      wall = Number(Object.entries(run.dig.finds ?? {}).find(([, f]) => f.kind === 'vault')?.[0] ?? -1);
    }
    if (wall < 0) throw new Error('no vault in 60 visits');
    const cols = run.map.cols;
    const c = wall % cols, r = Math.floor(wall / cols);
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => (r + dr) * cols + c + dc).find((i) => run.dig.kinds[i] === '');
    run.enemies = [];
    run.dig = { ...run.dig, hazards: [], hits: { ...run.dig.hits, [wall]: 4 } };
    run.player = { ...run.player, x: (open % cols) * 32 + 16, y: Math.floor(open / cols) * 32 + 16, path: [] };
    api.state = { ...api.state, run };
    await mine.enter(run, false);
    return { wall, cols, seed: run.seed, cells: run.dig.finds[wall].cells };
  }, DEPTH);
  await page.waitForTimeout(4500);
  const at = (cell, y) => page.evaluate(({ cell, cols, y }) => {
    const { mine, me } = window.__ph3d;
    const v = me.c.root.position.clone().set((cell % cols) + 0.5, y, Math.floor(cell / cols) + 0.5).project(mine.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }, { cell, cols: info.cols, y });
  await page.screenshot({ path: `${OUT}/${tag}-1-wall.png` });
  // Real taps on the cracked wall until it gives way (the first may only turn the avatar).
  for (let i = 0; i < 6; i++) {
    if (await page.evaluate((w) => !window.__ph3d.mine.run.dig.finds?.[w], info.wall)) break;
    await tap(await at(info.wall, 0.5));
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${tag}-2-vault.png` });
  const ground = await page.evaluate(() => window.__ph3d.mine.run.pouches.ground);
  console.log(tag, 'seed', info.seed, 'ground', JSON.stringify(ground));
  await page.waitForTimeout(3200); // the toast is gone: the chest alone, closed, in its tier
  await page.screenshot({ path: `${OUT}/${tag}-3-chest.png` });
  const chest = ground.find((g) => g.chest);
  if (!chest) throw new Error('no chest in the vault');
  const chestCell = Math.floor(chest.y / 32) * info.cols + Math.floor(chest.x / 32);
  for (let i = 0; i < 8; i++) {
    if (await page.evaluate(() => !window.__ph3d.mine.run.pouches.ground.some((g) => g.chest))) break;
    await tap(await at(chestCell, 0.25));
    await page.waitForTimeout(i === 0 ? 300 : 900);
    if (i === 0) await page.screenshot({ path: `${OUT}/${tag}-4-opening.png` });
  }
  await page.waitForSelector('.surprise-card:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${tag}-5-card.png` });
  console.log(tag, JSON.stringify(await page.evaluate(() => {
    const { api } = window.__ph3d;
    return { note: api.state.ledger.at(-1).note, card: document.querySelector('.surprise-card').innerText, wallet: api.state.player.wallet };
  })));
  const odds = page.locator('.surprise-card .sc-btn').first();
  if (size.touch) await odds.tap(); else await odds.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${tag}-6-odds.png` });
  console.log(tag, 'odds', JSON.stringify(await page.evaluate(() => document.querySelector('.surprise-card').innerText)));
  await page.context().close();
}
await browser.close();
