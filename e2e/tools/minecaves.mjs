// MINE CAVES slice 2 (coder, 1 Dec): shots of the 3D cave look through the Debug toggle (localStorage pb_debug_cave_mine = 1): a floor, the
// hint arrow (pity time forced), the ladder reveal (the ladder rock broken by a real dig). Prints draw calls and console errors.
// Usage: PW_CHROME=<chrome> node e2e/tools/minecaves.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5209';
const out = process.argv[3] ?? 'test-results/mc';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem('pb_debug_cave_mine', '1'));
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
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  await page.waitForTimeout(800);
  await S('00-ask');
  await click('.confirm-yes');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    return { cave: r?.dig?.cave, ladder: r?.dig?.ladder, cols: r?.map.cols, calls: window.__ph3d.mine.calls() };
  });
  console.log(name, 'start', JSON.stringify(info));
  await S('01-floor');
  // Walk a little so more of the cave is seen.
  await page.evaluate(() => { const r = window.__ph3d.api.state.run; r.player.hp = r.player.maxHp = 999; });
  // The hint: force the pity time.
  await page.evaluate(() => { const r = window.__ph3d.api.state.run; r.dig.enteredMs = r.timeMs - 400000; });
  await page.waitForTimeout(800);
  await S('02-hint');
  console.log(name, 'arrow visible', await page.evaluate(() => { const a = document.querySelector('.mine3d-arrow'); return a && !a.hidden; }));
  // The ladder: put the avatar beside the ladder rock, one hit short, and dig it for real.
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const { cols } = run.map;
    const L = run.dig.ladder;
    const free = [L - 1, L + 1, L - cols, L + cols].find((c) => run.dig.kinds[c] === '' && run.map.blocks[c] === 'floor');
    const U = 32;
    run.player.x = ((free % cols) + 0.5) * U;
    run.player.y = (Math.floor(free / cols) + 0.5) * U;
    run.player.path = [];
    run.player.hitsPerSwing = 99;
  });
  await page.waitForTimeout(1500);
  await S('03-before-ladder');
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const L = run.dig.ladder;
    void window.__ph3d.api.dungeonInput({ t: 'click_dig', c: L % run.map.cols, r: Math.floor(L / run.map.cols) });
  });
  await page.waitForTimeout(450);
  await S('04-ladder-pop');
  await page.waitForTimeout(1500);
  await S('05-ladder');
  console.log(name, 'ladder open', await page.evaluate(() => { const r = window.__ph3d.api.state.run; return r.dig.kinds[r.dig.ladder] === ''; }), 'calls', await page.evaluate(() => window.__ph3d.mine.calls()));
  console.log(name, 'errors', JSON.stringify(errors));
  await ctx.close();
}
await browser.close();
