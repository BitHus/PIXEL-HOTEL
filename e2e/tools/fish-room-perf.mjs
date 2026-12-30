// MEASURE (30 Dec, Codex 1044): what a hotel room full of fish costs a phone. Five long tanks (24 own fish), four curio shelves with twelve fish and twelve
// wall trophies at 360 x 780 (two pixels a dot, processor six times slower), against the same room without the fish.
// Usage: PORT=5971 OUT=<dir> [OLD=1: a build before SAVE 91, tanks fill themselves and the wall holds catch plaques] node e2e/tools/fish-room-perf.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const { PORT = '5971', OUT = 'test-results/fish-perf', OLD } = process.env;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
const wait = (ms) => page.waitForTimeout(ms);
try {
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })); });
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&hour=12&weather=clear`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
  await wait(3000);
  const cdp = await page.context().newCDPSession(page);
  const fill = (fish) => page.evaluate(async ([fish, old]) => {
    const { api, places, view, rig } = window.__ph3d;
    const room = api.state.rooms.find((r) => r.kind === 'hotel');
    if (view.room?.id !== room.id) { await places.open(room.id); await new Promise((r) => setTimeout(r, 3000)); }
    const s = api.state;
    const kinds = ['old_king_barbel', 'mirage_koi', 'northlight_char', 'glowgill', 'moonscale_eel', 'glass_sturgeon', 'lantern_carp', 'stripe_pike', 'copper_trout', 'mudfin', 'silver_dace', 'reed_minnow',
      ...(old ? ['pebble_perch', 'flint_bass', 'bark_chub', 'dune_goby', 'ember_shiner', 'clover_tench', 'stormwhisker', 'lodestone_gar', 'pond_loach', 'drizzle_darter', 'icebell_minnow', 'sunspot_bream'] : ['pincushion_puffer', 'bootfish', 'pearl_angler', 'bumble_angelfish', 'veil_ghostfish', 'dragonfin', 'knightfin', 'squire_swordfish', 'cask_carp', 'big_tipper', 'rainbow_wrasse', 'nightsky_betta'])];
    const cm = Object.fromEntries(kinds.map((id) => [id, { cm: 60, g: 0, at: 2 }]));
    let n = 0;
    const next = () => kinds[n++ % 24];
    const put = (typeId, x, y, shown) => ({ uid: s.nextUid + 1000 + (put.i = (put.i ?? 0) + 1), typeId, ownerId: s.player.id, roomId: room.id, x, y, facing: 'down', onItemUid: null, ...(shown && fish ? { shown: { ids: shown } } : {}) });
    const items = [];
    for (let i = 0; i < 5; i++) items.push(put('long_tank', 32 + (i % 3) * 64, 48 + Math.floor(i / 3) * 48, old ? null : Array.from({ length: i === 4 ? 4 : 5 }, next)));
    for (let i = 0; i < 4; i++) items.push(put('curio_shelf', i * 64, 0, Array.from({ length: 3 }, next)));
    for (let i = 0; i < 12; i++) { const id = next(); items.push(old ? put('best_catch_plaque', (i % 6) * 40, 0, [id]) : put(`bigcatch_${id}`, (i % 6) * 40, 0)); }
    const tankless = fish ? items : items.filter((i) => i.typeId !== 'long_tank' && !i.typeId.startsWith('bigcatch'));
    api.commit({ ...s, items: [...s.items.filter((i) => i.roomId !== room.id), ...tankless], player: { ...s.player, staged: false, fishRecords: cm } });
    view.setItems(api.state.items.filter((i) => i.roomId === room.id));
    rig.jumpTo({ x: room.w / 64, z: room.h / 64 }); rig.zoomBy?.(0.5);
    return [room.w, room.h, tankless.length].join();
  }, [fish, !!OLD]);
  const measure = (ms) => page.evaluate(async (ms) => {
    const { stage } = window.__ph3d, r = stage.renderer, scene = stage.scene;
    const parts = Object.fromEntries(['showcase-things', 'fish-show-tanks'].map((k) => { let n = 0, t = 0; const geo = new Set(); let bytes = 0; scene.getObjectByName(k)?.traverseVisible((o) => { if (!o.isMesh) return; n++; const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; if (!geo.has(g)) { geo.add(g); for (const a of [g.index, ...Object.values(g.attributes)]) bytes += a?.array.byteLength ?? 0; } }); return [k, `${n} draws, ${Math.round(t)} triangles, ${geo.size} shapes ${(bytes / 1048576).toFixed(2)} MB`]; }));
    const gaps = [], calls = [], tris = [];
    let last = performance.now(); const end = last + ms;
    while (last < end) { await new Promise((ok) => requestAnimationFrame(ok)); const t = performance.now(); gaps.push(t - last); last = t; calls.push(r.info.render.calls); tris.push(r.info.render.triangles); }
    const mid = (a, q = 0.5) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
    return { frame: `${mid(gaps).toFixed(1)} ms, 95%: ${mid(gaps, 0.95).toFixed(1)}`, draws: mid(calls), triangles: mid(tris), programs: r.info.programs.length, geometries: r.info.memory.geometries, textures: r.info.memory.textures, ...parts };
  }, ms);
  for (const fish of [false, true]) {
    console.log(fish ? 'FULL' : 'WITHOUT', await fill(fish));
    await wait(9000); // models and pictures come in
    await page.screenshot({ path: `${OUT}/${OLD ? 'old' : 'new'}-${fish ? 'full' : 'without'}.png` });
    for (const rate of [1, 6]) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await wait(1000);
      console.log(`processor /${rate}`, JSON.stringify(await measure(6000), null, 1));
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    // One read of every tank, as the room asks for each 10 seconds.
    if (fish) console.log('one read of all tanks (ms, 100 times)', await page.evaluate(async () => { const { api } = window.__ph3d; const u = api.state.items.filter((i) => i.typeId === 'long_tank' && i.roomId).map((i) => i.uid); const t = performance.now(); for (let n = 0; n < 100; n++) for (const id of u) await api.getShowcase(id); return ((performance.now() - t) / 100).toFixed(3); }));
  }
} finally {
  await browser.close();
}
