// FLOORS TO CHOOSE FROM (29 Dec): lays the three trial variants of a floor (client/src/three/shots/floorTrials.ts) in the running game, on the real floor
// material, and takes for each a large close-up by day in your room and one phone view (360 x 780, evening) of the tavern. Nothing is saved.
// Usage: node e2e/tools/floor-choice.mjs <dev port> <outdir> [--only=red_carpet]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [port, out, ...rest] = process.argv.slice(2);
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const WALL = { wood_planks: 'plaster', stone_tiles: 'brick', red_carpet: 'wood_panels', garden_pavers: 'ivy_brick', crypt_flagstones: 'fieldstone', blue_glaze_tiles: 'plank_batten' };
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [shot, kind, hour, viewport] of [['groot', 'hotel', 12, { width: 620, height: 620 }], ['spel', 'shop', 20, { width: 360, height: 780 }]]) {
  const ctx = await b.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); performance.setResourceTimingBufferSize(5000); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&notitle&stage=0&hour=${hour}`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) { await name.fill('Robin'); for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await page.waitForTimeout(900); } }
  await page.waitForFunction(() => window.__ph3d?.view, null, { timeout: 90000 });
  await page.waitForTimeout(6000);
  if (kind !== 'shop') { await page.evaluate((k) => window.__ph3d.places.openKind(k), kind); await page.waitForTimeout(3500); }
  await page.addStyleTag({ content: '#ui,.hud,#labels{visibility:hidden!important}#ui *{visibility:hidden!important}' });
  for (const [floor, wall] of Object.entries(WALL)) for (const k of only && !only.includes(floor) ? [] : [0, 1, 2]) {
    await page.evaluate(async ([f, w, i]) => {
      // The modules the game itself runs (a dev server adds ?t= to a file that was edited), so its own material is the one that changes.
      const url = (path) => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.includes(path)).pop() ?? path;
      const looks = await import(url('/src/three/room/styleLooks.ts'));
      const home = await import(url('/src/three/room/shell/homeRoom.ts'));
      const { TRIALS, TRIAL_BORDERS } = await import('/src/three/shots/floorTrials.ts');
      const { tone } = await import(url('/src/three/room/shell/tones.ts'));
      const mat = looks.styleMaterial('floor', looks.lookFor('floor', f));
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      TRIALS[f][i](c.getContext('2d'), Math.random, [], 512);
      const old = mat.map;
      const tex = new old.constructor(c);
      for (const p of ['magFilter', 'minFilter', 'wrapS', 'wrapT', 'colorSpace', 'anisotropy', 'generateMipmaps']) tex[p] = old[p];
      tex.repeat.set(64 / 512, 64 / 512);
      mat.map = tex;
      mat.emissiveMap = null; mat.emissive.set(0); mat.roughness = f === 'blue_glaze_tiles' ? 0.55 : 0.9;
      mat.needsUpdate = true;
      const bands = TRIAL_BORDERS[f];
      if (bands) home.BORDERS[f] = bands.map(([a, z, col]) => [a, z, tone(col)]);
      const v = window.__ph3d.view;
      window.__items ??= v.items.map((it) => ({ ...it }));
      const { floorCells, ...room } = v.room;
      v.setRoom({ ...room, floorStyle: f, wallStyle: w }, window.__items);
    }, [floor, wall, k]);
    // Close: a piece of floor of about six cells by the back wall, with the doll beside it for its size.
    if (shot === 'groot') await page.evaluate(() => {
      const r = window.__ph3d.rig; const V = r.camera.position.constructor; const [x, z, s] = [4, 8, 2.1];
      r.frame([new V(x - s, 0, z - s), new V(x + s, 0, z + s), new V(x - s, 0, z + s), new V(x + s, 0, z - s)], { x: 0, y: 0, w: innerWidth, h: innerHeight }, 6);
    });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${shot}-${floor}-${'ABC'[k]}.png` });
  }
  await ctx.close();
}
await b.close();
