// FLOORS AND WALLS TO CHOOSE FROM (29 Dec): lays trial variants (client/src/three/shots/floorTrials.ts, wallTrials.ts) in the running game, on the real
// material of that style, and takes for each a large close-up by day in your room and one phone view (360 x 780,
// evening): a floor in the tavern, a wall in your room. The light is the game's own. Saves nothing.
// Usage: node e2e/tools/style-choice.mjs <dev port> <outdir> [--only=reed_wall,...]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [port, out, ...rest] = process.argv.slice(2);
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',');
// style: [kind, what the other surface wears, how many]
const STYLES = { garden_pavers: ['floor', 'ivy_brick', 2], crypt_flagstones: ['floor crypt', 'fieldstone', 2], bone_wall: ['wall', 'stone_tiles', 4], copper_panels: ['wall', 'wood_planks', 3] };
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [shot, kind, hour, viewport, sides] of [['groot', 'hotel', 12, { width: 760, height: 620 }, 'floor crypt wall'], ['spel', 'shop', 20, { width: 360, height: 780 }, 'floor'], ['spel', 'hotel', 20, { width: 360, height: 780 }, 'crypt wall']]) {
  if (only && !only.some((id) => STYLES[id][0].split(' ').some((w) => sides.split(' ').includes(w) && (w !== 'floor' || !STYLES[id][0].includes('crypt'))))) continue;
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
  for (const [id, [on, other, count]] of Object.entries(STYLES)) for (let k = 0; k < (!sides.includes(on.split(' ').pop()) || (only && !only.includes(id)) ? 0 : count); k++) {
    const [side, crypt] = on.split(' ');
    await page.evaluate(async ([id, side, other, k, crypt]) => {
      // The modules the game itself runs (a dev server adds ?t= to a file that was edited), so its own material is the one that changes.
      const url = (path) => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.includes(path)).pop() ?? path;
      const looks = await import(url('/src/three/room/styleLooks.ts'));
      const dress = await import(url('/src/three/room/shell/styleDress.ts'));
      const trial = await import(`/src/three/shots/${side}Trials.ts`);
      const paint = trial.TRIALS[id][k];
      if (paint) {
      const n = side === 'floor' ? 512 : 384;
      const mat = looks.styleMaterial(side, looks.lookFor(side, id));
      const c = document.createElement('canvas');
      c.width = c.height = n;
      if (typeof paint === 'string') { const im = new Image(); im.src = paint; await im.decode(); c.getContext('2d').drawImage(im, 0, 0); } else paint(c.getContext('2d'), Math.random, [], n);
      const old = mat.map;
      const tex = new old.constructor(c);
      for (const p of ['magFilter', 'minFilter', 'wrapS', 'wrapT', 'colorSpace', 'anisotropy', 'generateMipmaps']) tex[p] = old[p];
      if (side === 'floor') tex.repeat.set(((trial.FINE?.[id] ?? 32) * 2) / n, ((trial.FINE?.[id] ?? 32) * 2) / n);
      else if (typeof paint === 'function') tex.repeat.set(192 / n, 192 / n); // a picture has 96 px a unit
      mat.map = tex;
      mat.emissiveMap = null;
      mat.emissive.set(0);
      [mat.roughness, mat.metalness] = trial.TRIAL_SHINE?.[id] ?? [0.9, 0];
      if (side === 'wall') { mat.userData.worldWall = true; Object.assign(dress.EXTRA_DRESS, trial.TRIAL_DRESS); mat.userData.dress = `${id}${k}`; }
      mat.needsUpdate = true;
      }
      const v = window.__ph3d.view;
      window.__items ??= v.items.map((it) => ({ ...it }));
      const { floorCells, ...room } = v.room;
      // A crypt floor is judged with the crypt's own furniture on it.
      const props = crypt ? [['coffin_table', 4.5, 7.5], ['bone_chair', 4.5, 9], ['skull_lamp', 2.5, 7.5], ['mimic_chest', 6.5, 8.5], ['skull_trophy', 6.5, 6.5], ['shard_lantern', 3.5, 5.5]].map(([typeId, x, y], i) => ({ uid: 990001 + i, typeId, ownerId: 1, roomId: room.id, x: x * 32, y: y * 32, facing: 'down', onItemUid: null })) : [];
      v.setRoom({ ...room, floorStyle: side === 'floor' ? id : other, wallStyle: side === 'floor' ? other : id }, [...window.__items, ...props]);
    }, [id, side, other, k, crypt]);
    // Close: about six cells of floor, or a stretch of the back wall with its window; the doll beside the floor shows its size.
    // Twice: the follow camera still eases back to the doll after the first one.
    for (const wait of [1500, 1200]) {
    if (shot === 'groot') await page.evaluate((side) => {
      const r = window.__ph3d.rig; const V = r.camera.position.constructor;
      const at = side === 'floor' ? [[1.4, 0, 5.4], [7, 0, 11], [1.4, 0, 11], [7, 0, 5.4]] : [[0, 0, 0], [0, 2.3, 0], [0, 0, 3.4], [0, 2.3, 3.4], [4.6, 0, 0], [4.6, 2.3, 0]];
      r.frame(at.map((p) => new V(...p)), { x: 0, y: 0, w: innerWidth, h: innerHeight }, 6);
    }, side);
    await page.waitForTimeout(wait);
    }
    await page.screenshot({ path: `${out}/${shot}-${id}-${'ABCD'[k]}.png` });
  }
  await ctx.close();
}
await b.close();
