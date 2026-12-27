// THE CHOPPING GAME and the skip (27 Dec), played with real touches (or the mouse from 1000 px wide).
// node e2e/tools/chop-view-27dec.mjs <port> <outdir>   (VP=WxH, FOOD=id, LEVEL=n, LOOK=json of the clothes, ONLY=look|skip|soak|spots, SLOW=1: processor 4x slower)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4971', out = 'tools/out/chop-view'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const food = process.env.FOOD ?? 'carrot_soup';
const level = Number(process.env.LEVEL ?? 5);
const only = process.env.ONLY ?? '';
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const cdp = await page.context().newCDPSession(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => /THREE|shader|WebGL/i.test(m.text()) && m.type() !== 'log' && errors.push(m.text().slice(0, 600)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}-${vw}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const down = (p) => (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y).then(() => page.mouse.down()));
const up = () => (touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up());
const tap = async (p) => { await down(p); await wait(40); await up(); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const visible = (sel) => page.locator(sel).first().isVisible();
const state = () => page.evaluate(() => {
  const { api, tavern, me } = window.__ph3d;
  const c = api.state.tavern.cooks[0];
  return { cook: c?.food ?? null, stirred: c?.stirred, leftS: c ? +((c.readyAt - Date.now()) / 1000).toFixed(1) : null, close: tavern.closeUp, walking: me.c.walking, gesture: me.c.gestureNow, tray: api.state.tavern.tray.length };
});
/** Taps while the cleaver hangs over the green (hit) or beside it. */
const cut = async (hit) => {
  await page.waitForFunction((hit) => { const c = window.__ph3d.tavern.chopping(); return c && c.ready && (hit ? Math.abs(c.off) < 0.2 : Math.abs(c.off) > 0.75); }, hit, { polling: 'raf', timeout: 8000 });
  await tap({ x: vw * 0.7, y: vh * 0.4 });
};
const start = async () => {
  await page.evaluate(async (food) => {
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, tavern: { ...s.tavern, cooks: [] } });
    await tavern.store.refresh();
    tavern.panels.openCooking(s.items.find((i) => i.typeId === 'stove').uid, food);
  }, food);
  await wait(500);
  await page.locator(`.cooking-panel [data-food="${food}"] button.primary`).first().click();
};

if (process.env.DBG) page.on('console', (m) => { if (m.text().startsWith('WALLDBG')) log(m.text()); });
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  log(await page.evaluate(() => window.__ph3d.api.state.items.filter((i) => ['stove', 'sink', 'brewing_barrel'].includes(i.typeId)).map((i) => [i.typeId, i.x, i.y, i.facing])));
  await page.evaluate(async ({ food, level, look, dx, dy, face }) => {
    const { api, me, tavern } = window.__ph3d;
    const s = api.state;
    const m = { ...s.player.materials };
    for (const id of ['carrot', 'potato', 'turnip', 'onion', 'leek', 'brown_cap', 'pebble_perch', 'lantern_carp', 'cabbage', 'pumpkin', 'root_ale']) m[id] = 40;
    const stove = s.items.find((i) => i.typeId === 'stove');
    const table = { ...stove, uid: 90001, typeId: 'prep_table', x: stove.x + dx, y: stove.y + dy, ...(face ? { facing: face } : {}) };
    api.commit({ ...s, items: [...s.items.filter((i) => i.typeId !== 'prep_table'), table], player: { ...s.player, level, materials: m, seen: { ...s.player.seen, roasted_turnip: 1, [food]: 1 } } });
    window.__ph3d.view.setItems(api.state.items);
    window.__ph3d.build.setItems(api.state.items);
    if (look) me.c.setLook({ ...me.c.look, ...look });
    await tavern.store.refresh();
  }, { dx: Number(process.env.DX ?? 64), dy: Number(process.env.DY ?? 0), face: process.env.FACE, food, level, look: process.env.LOOK ? JSON.parse(process.env.LOOK) : null });
  await page.evaluate(async () => {
    const { api, me } = window.__ph3d;
    const i = api.state.items.find((x) => x.typeId === 'stove');
    const path = await api.walk({ x: i.x, y: i.y + 24 });
    if (path) me.follow(path, null, false);
  });
  await wait(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
  log("frames per s", await page.evaluate(() => new Promise((d) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 1000 ? requestAnimationFrame(f) : d(n); }; f(); })));
  await shot("room");
  if (only === 'spots') {
    // Every place the rules allow for the table (32 px apart, each way round); SPOTS="x,y,facing ..." = a picture of the board from there.
    const all = await page.evaluate(async () => {
      const { api, view, build } = window.__ph3d;
      const out = [];
      await api.pickUpItem(90001);
      for (const facing of ['down', 'right', 'up', 'left']) for (let y = 0; y <= 320; y += 16) for (let x = 0; x <= 640; x += 32) {
        const r = await api.placeItem(90001, { center: { x, y }, facing, snap: true });
        if (!r) continue;
        const t = api.state.items.find((i) => i.uid === 90001);
        out.push(`${t.x},${t.y},${t.facing}`);
        await api.pickUpItem(90001);
      }
      view.setItems(api.state.items); build.setItems(api.state.items);
      return [...new Set(out)];
    });
    log(all.length, 'spots', all.join(' '));
    for (const spot of (process.env.SPOTS ?? '').split(' ').filter(Boolean)) {
      const ok = await page.evaluate(async (spot) => {
        const { api, view, build, tavern } = window.__ph3d;
        const [x, y, facing] = spot.split(',');
        await api.pickUpItem(90001);
        const r = await api.placeItem(90001, { center: { x: Number(x), y: Number(y) - (facing === 'down' ? 16 : 32) }, facing, snap: true });
        view.setItems(api.state.items); build.setItems(api.state.items);
        await tavern.store.refresh();
        return !!r;
      }, spot);
      if (!ok) { log(spot, 'refused'); continue; }
      await start();
      const came = await page.waitForFunction(() => window.__ph3d.tavern.chopping()?.ready, null, { timeout: 15000 }).then(() => true, () => false);
      log(spot, came ? 'board' : 'NO BOARD', await state());

      await shot(spot.replaceAll(',', '_'));
      await page.keyboard.press('Escape');
      await wait(1200);
    }
    throw new Error('only');
  }
  if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await start();
  await page.locator('.chop3d-look').waitFor({ timeout: 15000 });
  await wait(700);
  await shot('board');
  log('at the board', await state(), 'skip shown', await visible('.chop3d-look .pour3d-skip'));
  if (only === 'look') throw new Error('only');
  if (only === 'soak') {
    // Round after round: the counts and the memory must stay level.
    for (let i = 0; i < 12; i++) {
      for (let k = 0; k < 4; k++) await cut(true);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.cooks.length > 0 && !window.__ph3d.tavern.closeUp && !window.__ph3d.me.c.walking, null, { timeout: 9000 });
      log(i, await page.evaluate(() => { const r = window.__ph3d.stage.renderer.info; return { geometries: r.memory.geometries, textures: r.memory.textures, programs: r.programs.length, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6) }; }));
      await start();
      await page.locator('.chop3d-look').waitFor({ timeout: 15000 });
    }
    throw new Error('only');
  }
  if (only === 'skip') {
    await tap(await mid('.chop3d-look .pour3d-skip'));
    await wait(1200);
    log('skipped', await state());
    await shot('after-skip');
  } else {
    await cut(true);
    await wait(90);
    await shot('cut-1');
    await wait(250);
    await shot('cut-1-up');
    await cut(false);
    await cut(true);
    await wait(300);
    await shot('cut-3');
    await cut(true);
    await wait(150);
    await shot('cut-4');
    await wait(450);
    await shot('bowl');
    await page.waitForFunction(() => window.__ph3d.api.state.tavern.cooks.length > 0, null, { timeout: 5000 });
    log('on the stove', await state());
    await wait(700);
    await shot('back');
  }
  // EVERY PAN: beside it the view goes there by itself, once.
  await page.waitForFunction(() => !window.__ph3d.tavern.closeUp && !window.__ph3d.me.c.walking, null, { timeout: 9000 });
  const lead = await page.evaluate(async () => {
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, tavern: { ...s.tavern, cooks: s.tavern.cooks.map((c) => ({ ...c, food: 'potato_stew', readyAt: Date.now() + 40000 })) } });
    await tavern.store.refresh();
    return s.tavern.cooks.length;
  });
  const t0 = Date.now();
  await page.waitForFunction(() => window.__ph3d.tavern.closeUp, null, { timeout: 9000 });
  log('batches', lead, 'the pan opens by itself after ms', Date.now() - t0);
  await wait(700);
  await shot('pan-by-itself');
  if (level >= 40) await tap(await mid('.stir3d-look:not(.chop3d-look) .pour3d-skip'));
  else await tap(await mid('.stir3d-look:not(.chop3d-look) .pour3d-back'));
  await wait(2500);
  log('left the pan', await state(), 'spoon button', await visible('.stir3d'));
  await shot('left-pan');
  if (level >= 40) {
    await page.evaluate(async () => {
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      const stand = s.items.find((i) => i.typeId === 'tap_stand').uid;
      api.commit({ ...s, tavern: { ...s.tavern, taps: [{ standUid: stand, slot: 0, drink: 'root_ale', mugs: 6 }] } });
      await tavern.store.refresh();
      const path = await api.pourAt(stand, 0);
      window.__pour = path;
    });
    await page.locator('.pour3d:not(.stir3d-look) .pour3d-skip').waitFor({ timeout: 20000 });
    await wait(600);
    await shot('pour');
    await tap(await mid('.pour3d:not(.stir3d-look) .pour3d-skip'));
    await wait(250);
    await shot('pour-skipped');
    log('pour skipped', await state());
    await page.evaluate(async () => { const { api, me, panels } = window.__ph3d; me.follow(await api.walk({ x: me.pos.x, y: me.pos.y + 64 })); setTimeout(() => panels.show('level'), 900); });
    await wait(1800);
    await shot('level-card');
    await page.locator('.lvl-take').click();
    await wait(700);
    await shot('level-taken');
  } else {
    // Back before the last cut: nothing is cooked, nothing is used.
    const had = await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.player.materials));
    await start();
    await page.locator('.chop3d-look').waitFor({ timeout: 15000 });
    await wait(600);
    await cut(true);
    await tap(await mid('.chop3d-look .pour3d-back'));
    await wait(900);
    log('went back', await state(), 'bag the same', had === (await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.player.materials))));
    await shot('went-back');
  }
} catch (e) {
  log('STOP', String(e).slice(0, 300), await state().catch(() => null));
  await shot('stop');
} finally {
  log('errors', [...new Set(errors)].slice(0, 5));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]);
  process.exit(0);
}
