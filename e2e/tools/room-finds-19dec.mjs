// FARM 19 DEC B look check: wild finds placed as blocks in a ROOM (the tavern) show their find model, not a cube, at 412 x 915 and
// 360 x 780. node e2e/tools/room-finds-19dec.mjs [port] -> docs/art-sheets/room-finds-19dec/<w>-room.png (needs `npx vite --port <port>` in client/)
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const port = process.argv[2] || '5394';
const OUT = 'docs/art-sheets/room-finds-19dec';
mkdirSync(OUT, { recursive: true });
const KINDS = ['wild_bush', 'berry_bush', 'reed_bundle', 'ice_crystal', 'golden_clover', 'fairy_cap'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
for (const [w, h] of (process.argv[3] === 'one' ? [[412, 915]] : [[412, 915], [360, 780]])) {
  const log = [];
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=12`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await wait(5000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await wait(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await wait(4000);
  const placed = await page.evaluate(async (kinds) => {
    const ph = window.__ph3d;
    const a = ph.api;
    const p = a.state.player;
    const mats = { ...p.materials };
    for (const k of kinds) mats[k] = (mats[k] ?? 0) + 1;
    mats.dirt = (mats.dirt ?? 0) + 1;
    a.state = { ...a.state, player: { ...p, materials: mats } };
    const fc = Math.floor(ph.me.pos.x / 32);
    const fr = Math.floor(ph.me.pos.y / 32);
    const out = [];
    let i = 0;
    let last = null;
    for (const dr of [-2, -3, -1, -4, 1, 2])
      for (let dc = -3; dc <= 3 && i < kinds.length; dc++) {
        if (i >= kinds.length) break;
        const r = await a.placeBlock(fc + dc, fr + dr, kinds[i]);
        out.push([kinds[i], fc + dc, fr + dr, r.kind, r.problem ?? '']);
        if (r.kind === 'placed') {
          i++;
          last = r.room;
        }
      }
    if (last) ph.blocks.setRoom(last);
    return out.filter((x) => x[3] === 'placed').concat([[fc, fr, out.length]]);
  }, KINDS);
  console.log(w, JSON.stringify(placed));
  await wait(2500);
  await page.screenshot({ path: `${OUT}/${w}-room.png` });
  console.log(w, 'errors', log.slice(0, 4).join(' | ') || 'none');
  await ctx.close();
}
await b.close();
