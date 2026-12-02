// Stair BLOCKS look (STYLE slice 7): fresh save, two block staircases in the tavern (oak stairs rising east over plank stacks, plank
// stairs rising north), the avatar walked up to the top, shots at 360x780 and 1280x800.
// Usage: node e2e/tools/stairblockshot.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5199';
const out = process.argv[3] ?? 'test-results/stairblocks';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(4000);
  const info = await page.evaluate(async () => {
    const g = window.__ph3d;
    const api = g.api;
    const id = g.view.room.id;
    const room0 = api.state.rooms.find((r) => r.id === id);
    const cell = (bid, facing) => (facing === undefined ? { id: bid, hits: 0, hitAt: 0 } : { id: bid, hits: 0, hitAt: 0, facing });
    const P = cell('planks');
    const c0 = 7, r0 = 13;
    const blocks = { ...room0.blocks };
    // oak stairs rising EAST: floor, stair, plank, plank+stair, 2 planks, 2 planks+stair, 3 planks
    blocks[`${c0 + 1},${r0}`] = [cell('oak_stairs', 1)];
    blocks[`${c0 + 2},${r0}`] = [P];
    blocks[`${c0 + 3},${r0}`] = [P, cell('oak_stairs', 1)];
    blocks[`${c0 + 4},${r0}`] = [P, P];
    blocks[`${c0 + 5},${r0}`] = [P, P, cell('oak_stairs', 1)];
    blocks[`${c0 + 6},${r0}`] = [P, P, P];
    // plank stairs rising NORTH (step fronts toward the camera)
    blocks[`${c0 + 9},${r0 + 1}`] = [cell('plank_stairs', 0)];
    blocks[`${c0 + 9},${r0}`] = [P];
    blocks[`${c0 + 9},${r0 - 1}`] = [P, cell('plank_stairs', 0)];
    blocks[`${c0 + 9},${r0 - 2}`] = [P, P];
    const room = { ...room0, blocks };
    // commitBlocks = the API's own path after a place (state, save, walk grid rebuilt)
    api.commitBlocks({ ...api.state, rooms: api.state.rooms.map((r) => (r.id === id ? room : r)) });
    g.view.room = room;
    g.blocks.setRoom(room);
    const goal = { x: (c0 + 6.5) * 32, y: (r0 + 0.5) * 32 };
    const path = await api.walk(goal);
    if (path) g.me.follow(path);
    return { path: path ? path.map((p) => `${Math.floor(p.x / 32)},${Math.floor(p.y / 32)}`).join(' ') : null };
  });
  console.log(name, JSON.stringify(info));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${out}/stairblocks-${name}-mid.png` });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/stairblocks-${name}.png` });
  console.log(name, 'errors:', errors.slice(0, 5));
  await ctx.close();
}
await browser.close();
