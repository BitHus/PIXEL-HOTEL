// CARRY IT YOURSELF (27 Dec): dragging from the bag to a slot and back at the taps, and the hammer at the forge, with real touches (or the mouse from
// 1000 px wide). node e2e/tools/station-drag-27dec.mjs <port> <outdir> [taps|food|casks|forge]   (VP=WxH)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4931', out = 'tools/out/counter-forge', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: Number(process.env.DPR ?? 1) })).newPage();
const cdp = await page.context().newCDPSession(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${only || 'all'}-${vw}-${String(++n).padStart(2, '0')}-${name}.png` });
const down = (p) => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y).then(() => page.mouse.down());
const up = () => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up();
const move = (p) => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y);
const wait = (ms) => page.waitForTimeout(ms);
const tap = async (p, ms = 40) => { await down(p); await wait(ms); await up(); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const S = '.station-bag:not([hidden])';
const item = (id) => `${S} .sb-item[data-id="${id}"]`;
const line = () => page.locator(`${S} .sb-line`).innerText();
const give = (materials, tavern = {}) => page.evaluate(async ([materials, tavern]) => {
  const { api, tavern: t } = window.__ph3d;
  const s = api.state;
  api.commit({ ...s, player: { ...s.player, materials, wallet: { ...s.player.wallet, gems: 60 } }, tavern: { ...s.tavern, ...tavern } });
  await t.store.refresh();
}, [materials, tavern]);
/** Press, move in steps, and call `half` just before letting go. */
const dragTo = async (a, b, half, still = 0, steps = 8) => {
  await down(a);
  await wait(still || 16);
  for (let i = 1; i <= steps; i++) { await move({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }); await wait(16); }
  await half?.();
  await up();
};
/** What the canvas really shows, frame after frame round the anvil (a screenshot is far too slow for a blow of 0.4 s): one strip of `n` pictures. */
const film = async (name, n = 24, size = 130, at = 'anvil') => {
  const url = await page.evaluate(([n, size, where]) => new Promise((done) => {
    const { rig } = window.__ph3d;
    const V = rig.camera.position.constructor;
    const src = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0];
    const [k, row] = [src.width / src.clientWidth, 6];
    const px = Math.round(size * k);
    const out = Object.assign(document.createElement('canvas'), { width: px * row, height: px * Math.ceil(n / row) });
    const g = out.getContext('2d');
    let i = 0;
    const frame = () => {
      const at = rig.toScreen(where ? new V(window.__anvil.c + 2.6, 0.75, window.__anvil.r + 1.8) : window.__ph3d.me.c.root.position.clone().add(new V(0, 0.6, 0)));
      g.drawImage(src, (at.x - size / 2) * k, (at.y - size / 2) * k, px, px, (i % row) * px, Math.floor(i / row) * px, px, px);
      if (++i < n) requestAnimationFrame(frame); else done(out.toDataURL('image/png'));
    };
    requestAnimationFrame(frame);
  }), [n, size, at]);
  writeFileSync(`${out}/${only || 'all'}-${vw}-film-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
};
const slot = (i) => mid(`${S} .sb-slot[data-slot="${i}"]`);
const lit = () => page.evaluate(() => ({ can: [...document.querySelectorAll('.sb-slot.can')].map((x) => x.dataset.slot), over: document.querySelector('.sb-slot.over')?.dataset.slot ?? null, bag: !!document.querySelector('.sb-sheet.over'), pics: document.querySelectorAll('.sb-drag').length }));
const state = () => page.evaluate(() => { const { api, panels, me } = window.__ph3d; return { taps: api.state.tavern.taps.map((x) => `${x.slot}:${x.drink}:${x.mugs}`), bag: api.state.player.materials, gems: api.state.player.wallet.gems, open: panels.open, at: me.pos }; });
const boxes = () => page.evaluate(() => [...document.querySelectorAll('.station-bag:not([hidden]) :is(button)')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }).filter(([w, h]) => w < 44 || h < 44));

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&square=1&hour=${process.env.HOUR ?? 12}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  if (!only || only === 'taps') {
    const many = Object.fromEntries(['dirt', 'stone', 'wood', 'turnip', 'potato', 'carrot', 'turnip_seed', 'potato_seed', 'carrot_seed', 'copper_ore', 'iron_ore', 'silver_ore', 'copper_bar', 'iron_bar', 'potato_stew', 'carrot_soup', 'barley', 'honey', 'hops', 'grapes', 'apple', 'flour', 'bread', 'sand', 'grass', 'clay', 'coal', 'gold_ore', 'cobalt_ore', 'silver_bar', 'gold_bar', 'mushroom', 'pumpkin', 'onion', 'cabbage', 'wheat', 'berries', 'egg', 'milk'].map((k) => [k, 3]));
    await give({ ...many, root_ale: 30, sweetmead: 9 }, { taps: [] });
    const tapAt = () => page.evaluate(() => { const { view, rig, api } = window.__ph3d; const it = api.state.items.find((i) => i.typeId === 'tap_stand'); const m = view.model(it.uid); return rig.toScreen(m.localToWorld(m.position.clone().set(0, 0.5, 0))); });
    await tap(await tapAt());
    await page.waitForSelector(S, { timeout: 9000 }).catch(async () => { await wait(1500); await tap(await tapAt()); await page.waitForSelector(S, { timeout: 9000 }); });
    await wait(1500);
    await shot('open');
    log('line', await line(), 'small', await boxes());
    const ale = await mid(item('root_ale'));
    await dragTo(ale, await slot(1), async () => { log('over slot 1', await lit()); await shot('drag'); });
    await wait(500);
    log('ale in 1?', (await state()).taps, await lit());
    await shot('in');
    await dragTo(await mid(item('sweetmead')), { x: vw / 2, y: 90 }, async () => { log('nowhere', await lit()); await shot('nowhere'); });
    await wait(400);
    log('mead stays', (await state()).taps, (await state()).bag.sweetmead, await lit());
    await dragTo(await mid(item('sweetmead')), await slot(1), async () => log('mead on ale', await lit()));
    await wait(400);
    log('refused', (await state()).taps);
    await dragTo(await slot(1), await mid(item('stone')), async () => { log('to bag', await lit()); await shot('back-drag'); });
    await wait(600);
    log('taken back', (await state()).taps, (await state()).bag.root_ale);
    await shot('back');
    await tap(await mid(item('root_ale')));
    await wait(500);
    log('tap still fills', (await state()).taps);
    await down(await mid(item('sweetmead'))); await wait(480); await up(); await wait(500);
    log('hold still fills', (await state()).taps);
    const top = () => page.evaluate(() => { const g = document.querySelector('.station-bag:not([hidden]) .sb-grid'); return [Math.round(g.scrollTop), g.scrollHeight - g.clientHeight]; });
    const g = await page.locator(`${S} .sb-grid`).boundingBox();
    const [before, was] = [await top(), (await state()).taps];
    if (touch) {
      const from = await mid(item('stone'));
      await dragTo({ x: from.x, y: g.y + g.height - 20 }, { x: from.x, y: g.y + 15 }, null, 0, 6);
      await wait(700);
      log('swipe on a dim item', before, await top());
      await page.evaluate(() => { document.querySelector('.station-bag:not([hidden]) .sb-grid').scrollTop = 0; });
      // Everything fits: the first item is lit, and the bag still scrolls from it.
      await tap(await slot(0)); await wait(700);
      const a = await mid(item('root_ale'));
      await dragTo({ x: a.x, y: a.y + 14 }, { x: a.x, y: g.y + 3 }, null, 0, 5);
      await wait(600);
      log('swipe on a lit item inside the bag', await top(), (await state()).taps, 'was', was);
    } else {
      await page.mouse.move(g.x + 60, g.y + 60); await page.mouse.wheel(0, 120); await wait(300);
      log('wheel', before, await top());
    }
    await page.keyboard.press('Escape');
    await wait(400);
  }
  /** In, over a wrong slot, and back out again: the same three drags at the food counter and the casks. */
  const three = async (good, dim, read, at = 1) => {
    log('line', await line(), 'small', await boxes());
    await dragTo(await mid(item(good)), await slot(at), async () => { log(`${good} over ${at}`, await lit()); await shot('drag'); });
    await wait(700);
    log('in', await read());
    await shot('in');
    await film('work', 12, 150, null);
    await dragTo(await mid(item(dim)), await slot(0), async () => log(`${dim} lights`, await lit()));
    await wait(400);
    log('refused', await read());
    await dragTo(await slot(at), await mid(item(dim)), async () => { log('to bag', await lit()); await shot('back-drag'); });
    await wait(700);
    log('taken back', await read());
    await shot('back');
    await tap(await mid(item(good)));
    await wait(600);
    log('tap still fills', await read());
    await page.keyboard.press('Escape');
    await wait(500);
  };
  const pieceAt = (uid, y) => page.evaluate(([uid, y]) => { const { view, rig } = window.__ph3d; const m = view.model(uid); return rig.toScreen(m.localToWorld(m.position.clone().set(0, y, 0))); }, [uid, y]);
  const openPiece = async (uid, y) => {
    // Come close first: the camera follows, and nobody taps a thing off the screen.
    await page.evaluate(async (uid) => { const { api, me } = window.__ph3d; const it = api.state.items.find((i) => i.uid === uid); for (const [dx, dy] of [[24, 55], [0, 60], [0, 90], [-80, 60], [80, 60], [0, -90], [-90, 0], [90, 0]]) { const path = await api.walk({ x: it.x + dx, y: it.y + dy }); if (path?.length) { me.follow(path); break; } } }, uid);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
    await wait(900);
    for (let i = 0; i < 4; i++) {
      await tap(await pieceAt(uid, y));
      if (await page.waitForSelector(S, { timeout: 6000 }).catch(() => null)) return wait(1200);
    }
    throw new Error('the bag stays shut');
  };
  if (!only || only === 'food') {
    await give({ dirt: 12, stone: 9, potato_stew: 7, carrot_soup: 3, turnip: 4 }, { stash: [] });
    await openPiece(await page.evaluate(() => window.__ph3d.api.state.items.find((i) => i.typeId === 'serving_hatch' || i.typeId === 'food_counter').uid), 0.7);
    await three('potato_stew', 'dirt', () => page.evaluate(() => { const s = window.__ph3d.api.state; return [s.tavern.stash.map((x) => `${x.slot}:${x.dish}:${x.plates}`), s.player.materials.potato_stew ?? 0]; }));
  }
  if (!only || only === 'casks') {
    if (!(await page.evaluate(() => window.__ph3d.api.state.items.some((i) => i.typeId === 'keg_rack')))) {
      await give({}, {});
      log('cellar', await page.evaluate(async () => { const { api } = window.__ph3d; const s = api.state; api.commit({ ...s, player: { ...s.player, level: 50, renown: 9999, wallet: { ...s.player.wallet, gems: 99999 } } }); return s.player.cellarRoomId !== undefined; }));
      await wait(500);
      await page.reload();
      await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
      await wait(3000);
    }
    await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
    await wait(1500);
    await give({ dirt: 12, stone: 9, root_ale: 30, sweetmead: 9, turnip: 4 }, { casks: [] });
    const rack = await page.evaluate(() => { const { api, view } = window.__ph3d; const all = api.state.items.filter((i) => i.roomId === view.room.id && /rack|cask|barrel/.test(i.typeId)); return all.find((i) => i.typeId === 'keg_rack') ?? all[0]; });
    log('rack', rack?.typeId);
    await openPiece(rack.uid, 0.6);
    await three('root_ale', 'dirt', () => page.evaluate(() => { const s = window.__ph3d.api.state; return [s.tavern.casks.map((x) => `${x.slot}:${x.drink}:${x.mugs}`), s.player.materials.root_ale ?? 0]; }), rack.typeId === 'keg_rack' ? 1 : 0);
  }
  if (!only || only === 'forge') {
    await give({ copper_ore: 17, iron_ore: 7, dirt: 12, copper_bar: 1, silver_ore: 2 });
    await page.evaluate(() => dispatchEvent(new CustomEvent('pb-square-go')));
    await page.waitForFunction(() => window.__ph3d.places.square()?.inSquare, null, { timeout: 30000 });
    await wait(3000);
    const root = process.cwd().replaceAll('\\', '/');
    await page.evaluate(async (root) => { const sh = await import(`/@fs/${root}/shared/src/square.ts`); window.__anvil = sh.getStall('square_anvil').cell; const { api, me } = window.__ph3d; me.follow(await api.walk(sh.stallFront('square_anvil'))); }, root);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
    await wait(1000);
    const spot = (x, y, z) => page.evaluate(([x, y, z]) => { const { rig } = window.__ph3d; const V = rig.camera.position.constructor; return rig.toScreen(new V(window.__anvil.c + x, y, window.__anvil.r + z)); }, [x, y, z]);
    await page.evaluate(() => window.__ph3d.me.c.equipTool('pickaxe'));
    // The counter and the smith still give the stall; the anvil and the fire give the forge at once.
    for (const [name, x, y, z] of [['counter', 1.2, 0.8, 1.9], ['smith', 1.55, 1.0, 1.1]]) {
      await tap(await spot(x, y, z));
      await page.waitForSelector('.stall-forge', { timeout: 15000 });
      log(name, (await state()).open);
      await page.keyboard.press('Escape');
      await wait(600);
    }
    for (const [name, x, y, z] of [['fire', 2.38, 1.0, 1.42], ['anvil', 2.36, 0.75, 1.9]]) {
      await tap(await spot(x, y, z));
      await page.waitForSelector(S, { timeout: 9000 });
      log(name, (await state()).open);
      if (name === 'fire') { await page.keyboard.press('Escape'); await wait(600); }
    }
    await wait(1700);
    await shot('forge-open');
    log('stands', await page.evaluate(() => { const { me } = window.__ph3d; const a = window.__anvil; return { x: me.pos.x / 32 - a.c, z: me.pos.y / 32 - a.r, held: me.c.held }; }));
    if (process.env.GRID) log('grid', await page.evaluate(async () => { const { api, me } = window.__ph3d; const a = window.__anvil; const r = []; for (let z = 0.6; z <= 2.7; z += 0.2) { let l = z.toFixed(1) + ' '; for (let x = 2.2; x <= 3.7; x += 0.1) { const p = await api.walk({ x: (a.c + x) * 32, y: (a.r + z) * 32 }); const e = p?.at(-1) ?? null; l += e && Math.hypot(e.x / 32 - a.c - x, e.y / 32 - a.r - z) < 0.06 ? '.' : '#'; } r.push(l); } return r.join('\n'); }));
    await dragTo(await mid(item('copper_ore')), await slot(0), async () => { log('ore over', await lit()); await shot('ore-drag'); });
    await film('blow');
    await wait(900);
    log('one bar', (await state()).bag, await page.evaluate(() => window.__ph3d.me.c.gestureNow));
    const ore = await mid(item('copper_ore'));
    for (let i = 0; i < 6; i++) { await tap(ore, 30); await wait(60); }
    await wait(500);
    log('six quick', (await state()).bag, await page.evaluate(() => window.__ph3d.me.c.gestureNow));
    await dragTo(await slot(1), await mid(item('dirt')), async () => log('forge slot is no store', await lit()));
    await wait(3000);
    await page.keyboard.press('Escape');
    await wait(300);
    log('closed', await page.evaluate(() => [window.__ph3d.me.c.held, window.__ph3d.me.c.gestureNow]));
    await shot('closed');
  }
} catch (e) { await shot('FAIL'); log('FAIL', String(e)); }
log('errors', errors);
await browser.close();
