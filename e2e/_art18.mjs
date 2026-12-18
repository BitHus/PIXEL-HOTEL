// Art polish 18 Dec shots: crop box panel, course chip vs stone hunt, ore cart. node artshots.mjs <port> <outdir> <tag> [only]
import { chromium } from 'playwright';
const [port = '5394', out = '.', tag = 'after', only = ''] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
async function start(w, h, extra = '') {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); localStorage.setItem('pb_debug_cave_mine', '1'); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0${extra}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  return { ctx, page };
}
if (!only || only === 'box') {
  const { ctx, page } = await start(412, 915);
  await page.evaluate(() => {
    const s = window.__ph3d.api.state;
    s.tavern.renown = 400;
    for (const id of ['turnip', 'potato', 'carrot', 'pumpkin', 'beet', 'leek', 'onion', 'cabbage', 'parsnip', 'barley']) s.player.materials[id] = id === 'carrot' || id === 'turnip' ? 7 : 2;
  });
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => void window.__ph3d.places.square().talk('seed_barrow'));
  await page.waitForFunction(() => !!document.querySelector('.stall-panel:not([hidden]) .crop-box'), null, { timeout: 40000 }).catch(() => console.log('no crop box'));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/cropbox-${tag}-412.png` });
  const box = page.locator('.crop-box').first();
  if (await box.count()) await box.screenshot({ path: `${out}/cropbox-${tag}-close.png` });
  await ctx.close();
}
if (!only || only === 'chip') {
  const { ctx, page } = await start(360, 780);
  await page.evaluate(() => {
    const ui = document.getElementById('ui');
    const hunt = document.createElement('div');
    hunt.className = 'stone-hunt';
    const a = document.createElement('button');
    a.textContent = 'Find stone: dig here';
    const x = document.createElement('button');
    x.textContent = '×';
    hunt.append(a, x);
    const chip = document.createElement('button');
    chip.className = 'btn course-chip3d';
    chip.textContent = '0:12.4  Lantern 2';
    ui.append(hunt, chip);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/chip-${tag}-both.png`, clip: { x: 0, y: 0, width: 360, height: 220 } });
  await page.evaluate(() => { document.querySelectorAll('.stone-hunt, .g2').forEach((e) => { e.hidden = true; }); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/chip-${tag}-alone.png`, clip: { x: 0, y: 0, width: 360, height: 220 } });
  await ctx.close();
}
if (!only || only === 'cart') {
  const { ctx, page } = await start(412, 915);
  await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  await page.waitForTimeout(1000);
  await page.locator('.confirm-yes').first().dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    if (!run?.dig?.cave) return { cave: false };
    run.floor = 3;
    run.player.hp = run.player.maxHp = 999;
    const { cols } = run.map;
    const L = run.dig.ladder;
    const free = [L - 1, L + 1, L - cols, L + cols].find((c) => run.dig.kinds[c] === '' && run.map.blocks[c] === 'floor');
    run.player.x = ((free % cols) + 0.5) * 32;
    run.player.y = (Math.floor(free / cols) + 0.5) * 32;
    run.player.path = [];
    run.player.hitsPerSwing = 99;
    run.bag.gems = 4;
    return { cave: true, floor: run.floor, maxFloors: run.maxFloors };
  });
  console.log('mine', JSON.stringify(info));
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const L = run.dig.ladder;
    void window.__ph3d.api.dungeonInput({ t: 'click_dig', c: L % run.map.cols, r: Math.floor(L / run.map.cols) });
  });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${out}/cart-${tag}-ladder.png` });
  // zoom in for a close look
  await page.evaluate(() => { window.__ph3d.rig.zoomBy(1.9); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/cart-${tag}-close.png` });
  console.log('calls at ladder', await page.evaluate(() => window.__ph3d.mine.calls()));
  // go down: stand on the ladder
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const L = run.dig.ladder;
    void window.__ph3d.api.dungeonInput({ t: 'click_point', x: ((L % run.map.cols) + 0.5) * 32, y: (Math.floor(L / run.map.cols) + 0.5) * 32 });
  });
  await page.waitForTimeout(2500);
  const deeperBtn = page.locator('button:has-text("Go deeper"), button:has-text("Deeper")').first();
  console.log('deeper button', await deeperBtn.count());
  if (await deeperBtn.count()) await deeperBtn.dispatchEvent('click');
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(250);
    const f = await page.evaluate(() => window.__ph3d.api.state.run?.floor);
    if (f === 4) break;
  }
  const down = await page.evaluate(() => ({ floor: window.__ph3d.api.state.run?.floor, banked: !!window.__ph3d.api.state.run?.banked }));
  console.log('after down', JSON.stringify(down));
  let t = 0;
  for (const ms of [1000, 300, 300, 300, 400]) {
    await page.waitForTimeout(ms);
    t += ms;
    await page.screenshot({ path: `${out}/cart-${tag}-depart-${t}.png` });
  }
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
