// BLOCK FACES 24 DEC: blocks an older save may still have in a room, seen in the tavern from four camera angles, 360 x 780.
// New room blocks are off in the one world, so they are laid here by the shared rule. node e2e/tools/block-faces-room-24dec.mjs <port> <outDir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5391', out = 'out'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
const wait = (ms) => page.waitForTimeout(ms);
const open = async (first) => {
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=11`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  if (first) {
    const go = page.locator('button:has-text("Open my tavern")').first();
    await go.waitFor({ timeout: 120000 });
    await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
    await go.dispatchEvent('click');
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await wait(5000);
};
await open(true);
console.log(await page.evaluate(async (root) => {
  const S = await import(`/@fs/${root}/shared/src/index.ts`);
  const a = window.__ph3d.api, id = window.__ph3d.view.room.id, log = [];
  const lay = [[6, 9, 'tidestone', 3], [7, 9, 'tidestone', 2], [9, 9, 'rune_stone', 3], [10, 9, 'rune_stone', 2], [6, 11, 'starcore', 2], [7, 11, 'quartz', 1], [9, 11, 'carved_stone', 2], [10, 11, 'red_porcelain', 1]];
  for (const [c, r, k, n] of lay) for (let h = 0; h < n; h++) {
    a.state.player.materials[k] = 3;
    const res = S.placeBlock(a.state, id, c, r, k, Date.now(), { standing: [], from: null, roomBlocks: true });
    log.push(res.ok ? 'ok' : `${k}:${res.problem}`);
    if (res.ok) a.commitBlocks(res.state);
  }
  a.flushSave();
  return log.join(' ');
}, process.cwd().replaceAll('\\', '/')));
await open(false);
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden!important}' });
for (const yaw of [0, 90, 180, 270]) {
  if (yaw) { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); }
  await page.screenshot({ path: `${out}/room-${yaw}.png` });
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
