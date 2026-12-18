// M-G mine critters shot (19 Dec): enter the cave mine, pick a run seed that makes the first critter drop a find, kill it, shoot.
// npx tsx e2e/_critters19.mts <port> <outdir>
import { chromium } from 'playwright';
import { mineCritterDrop } from '../shared/src/dungeon/mineCritters.ts';

const [port = '5471', out = '.'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
for (const [w, h] of [
  [412, 915],
  [360, 780],
] as const) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('pb_debug_cave_mine', '1');
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!(window as any).__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const w = window as any;
    w.__ph3d.api.state.player.level = 3;
    void w.__ph3d.mine.askEnter();
  });
  await page.waitForTimeout(1000);
  await page.locator('.confirm-yes').first().dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const run = (window as any).__ph3d.api.state.run;
    if (!run?.dig?.cave) return null;
    if (run.enemies.length === 0) return { none: true, depth: run.dig.depth } as any;
    const e = run.enemies[0];
    return { depth: run.dig.depth, id: e.id, kind: e.kind };
  });
  console.log(w, 'mine', JSON.stringify(info));
  if (!info || info.none) {
    await ctx.close();
    continue;
  }
  let seed = 1;
  while (!mineCritterDrop(seed, info.depth, info.id, info.kind)) seed++;
  const drop = mineCritterDrop(seed, info.depth, info.id, info.kind);
  await page.evaluate(
    ([s, id]) => {
      const run = (window as any).__ph3d.api.state.run;
      run.seed = s;
      run.player.hp = run.player.maxHp = 999;
      const e = run.enemies.find((x: any) => x.id === id);
      e.hp = 1;
      run.player.x = e.x + 20;
      run.player.y = e.y;
      run.player.path = [];
    },
    [seed, info.id] as const,
  );
  await page.waitForTimeout(600);
  for (let k = 0; k < 6; k++) {
    await page.evaluate((id) => void (window as any).__ph3d.api.dungeonInput({ t: 'click_enemy', id }), info.id);
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => (window as any).__ph3d.rig.zoomBy(1.6));
  await page.waitForTimeout(700);
  const drops = await page.evaluate(() => { const r = (window as any).__ph3d.api.state.run; return JSON.stringify({ d: r?.drops ?? [], slots: r?.bag?.slots, en: r?.enemies?.map((e: any) => [e.id, e.hp]), seed: r?.seed }); });
  console.log(w, 'expected', JSON.stringify(drop), 'drops', drops);
  await page.screenshot({ path: `${out}/critter-drop-${w}.png` });
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
