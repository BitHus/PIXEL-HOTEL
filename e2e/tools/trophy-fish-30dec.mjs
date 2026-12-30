// DEV (30 Dec): your own fish in the tank, wall trophies and heavy fish. In the own hotel room: the long tank by itself, the bag at the tank, a real tap on a fish and
// back; the trophies on the wall from four sides; the Fish Book; then real casts whose fish we choose (a small one, a trophy, a giant).
// TWELVE=1: the funny twelve instead, five in the long tank, three in the fish tank, three on the wall, and all of them caught.
// Usage: PORT=5971 OUT=<dir> [OLD=1] [TWELVE=1] [ONLY=room,book,catch] node e2e/tools/trophy-fish-30dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const { PORT = '5971', OUT = 'test-results/trophy', OLD, ONLY = 'room,book,catch', TWELVE } = process.env;
const NEW = 'pincushion_puffer,bootfish,pearl_angler,bumble_angelfish,veil_ghostfish,dragonfin,knightfin,squire_swordfish,cask_carp,big_tipper,rainbow_wrasse,nightsky_betta'.split(',');
const [W, H] = (process.env.VP ?? '360x780').split('x').map(Number);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const touch = W < 1000;
const page = await (await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 400)));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png` });
const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
const press = async (sel, ms = 700) => { const b = await page.locator(sel).first().boundingBox({ timeout: 8000 }); await tap(b.x + b.width / 2, b.y + b.height / 2); await wait(ms); };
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
  console.log(await page.evaluate(async ([old, twelve]) => {
    const { api, places } = window.__ph3d;
    const room = api.state.rooms.find((r) => r.kind === 'hotel');
    await places.open(room.id);
    await new Promise((r) => setTimeout(r, 3000));
    const s = api.state;
    const cm = { reed_minnow: 7, mudfin: 18, stripe_pike: 85, moonscale_eel: 90, old_king_barbel: 196, mirage_koi: 78, lantern_carp: 60, glass_sturgeon: 160 };
    if (twelve) for (const id of twelve) cm[id] = { bumble_angelfish: 32, squire_swordfish: 200, cask_carp: 140, big_tipper: 120, rainbow_wrasse: 110, nightsky_betta: 95 }[id] ?? 45;
    const fishRecords = Object.fromEntries(Object.entries(cm).map(([id, n]) => [id, { cm: n, g: 0, at: 2 }]));
    const materials = { ...s.player.materials, reed_minnow: 3, mudfin: 4, old_king_barbel: 2, mirage_koi: 1, moonscale_eel: 2, stripe_pike: 2 };
    const fishSizes = { reed_minnow: { small: 2, large: 0, huge: 0 }, mudfin: { small: 1, large: 0, huge: 2 }, old_king_barbel: { small: 1, large: 0, huge: 1 }, stripe_pike: { small: 1, large: 0, huge: 1 } };
    const seen = { ...s.player.seen, ...Object.fromEntries(Object.keys(cm).map((id) => [id, { count: 2, firstSeenAt: 2 }])) };
    const board = (id) => (old ? 'best_catch_plaque' : `bigcatch_${id}`);
    const wall = twelve ? ['squire_swordfish', 'cask_carp', 'big_tipper'] : ['mudfin', 'stripe_pike', 'old_king_barbel'];
    const want = [['long_tank', 150, 60], ['fish_tank', 70, 70], [board(wall[0]), 60, -36], [board(wall[1]), 130, -36], [board(wall[2]), 205, -36]];
    const items = want.map(([typeId], i) => ({ uid: s.nextUid + i, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }));
    api.commit({ ...s, nextUid: s.nextUid + 9, items: [...s.items.filter((i) => i.roomId !== room.id), ...items], player: { ...s.player, staged: false, fishRecords, biggest: cm, materials, fishSizes, seen } });
    const out = [];
    for (const [i, it] of items.entries()) {
      let ok = null;
      for (const dy of [0, 4, 8, 16, -8, 24]) for (const dx of [0, 8, -8, 16, -16, 32, -32]) if (!ok) ok = await api.placeItem(it.uid, { center: { x: want[i][1] + dx, y: want[i][2] + dy }, facing: 'down', snap: true }).catch(() => null);
      if (old && i > 1) await api.setShown(it.uid, 0, ['mudfin', 'stripe_pike', 'old_king_barbel'][i - 2]);
      const n = api.state.items.find((q) => q.uid === it.uid);
      out.push([n.typeId, n.x, n.y, n.roomId !== null]);
    }
    if (twelve) api.commit({ ...api.state, items: api.state.items.map((i) => (i.typeId === 'long_tank' ? { ...i, shown: { ids: ['cask_carp', 'nightsky_betta', 'big_tipper', 'rainbow_wrasse', 'pincushion_puffer'] } } : i.typeId === 'fish_tank' && i.roomId === room.id ? { ...i, shown: { ids: ['bootfish', 'pearl_angler', 'knightfin'] } } : i)) });
    window.__ph3d.view.setItems(api.state.items);
    return JSON.stringify([room.w, room.h, out]);
  }, [OLD, TWELVE ? NEW : null]));
  await wait(6000);
  const look = async (tag, ids, deg, lift = 0) => {
    await page.evaluate(({ ids, deg, W, H, lift }) => {
      const { rig, view, api } = window.__ph3d, V = rig.camera.position.constructor;
      rig.faceYaw((deg * Math.PI) / 180);
      const pts = ids.flatMap((t) => { const it = api.state.items.filter((n) => n.roomId && n.typeId.startsWith(t)); return it.flatMap((n) => { const p = view.model(n.uid).getWorldPosition(new V()); return [-0.9, 0.9].flatMap((x) => [0, 1.2].map((y) => new V(p.x + x, p.y + y, p.z))); }); });
      window.__hold = setInterval(() => rig.frame(pts, { x: 14, y: 14, w: W - 28, h: H - 28 - lift }, 9), 16);
    }, { ids, deg, W, H, lift });
    await wait(1500);
    await shot(tag);
    await page.evaluate(() => clearInterval(window.__hold));
  };
  const hide = async (on) => page.evaluate((v) => { let s = document.getElementById('hideui'); if (!s) { s = document.createElement('style'); s.id = 'hideui'; document.head.append(s); } s.textContent = v ? '#ui, .hud, body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' : ''; }, on);
  if (ONLY.includes('room')) {
    await shot('1-room');
    await hide(true);
    await look('2-tank-auto', ['long_tank'], 0);
    for (const d of [0, 45, 180, 315]) await look(`3-wall-${d}`, [OLD ? 'best_catch' : 'bigcatch'], d);
    if (TWELVE) for (let n = 0; n < 4; n++) { await look(`t-long-${n}`, ['long_tank'], n * 15); await look(`t-small-${n}`, ['fish_tank'], n * 15); }
    await hide(false);
    if (!OLD && !TWELVE) {
      const at = await page.evaluate(() => { const { view, api, rig } = window.__ph3d; rig.faceYaw(0); const it = api.state.items.find((n) => n.typeId === 'long_tank'); const p = view.model(it.uid).getWorldPosition(new rig.camera.position.constructor()); p.y += 0.65; return new Promise((r) => setTimeout(() => r(rig.toScreen(p)), 900)); });
      await tap(at.x, at.y); await wait(1500); await shot('4-bag');
      await press('.sb-item[data-id="old_king_barbel:huge"]', 900);
      await press('.sb-item[data-id="reed_minnow:small"]', 900);
      await press('.sb-item[data-id="mirage_koi:medium"]', 900); await shot('5-three-in');
      await press('.sb-item[data-id="mudfin:huge"]', 900);
      await press('.sb-item[data-id="moonscale_eel:medium"]', 900);
      await press('.sb-item[data-id="stripe_pike:huge"]', 500); await shot('6-full');
      console.log('small targets', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.station-bag:not([hidden]) button')].map((b) => [b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 44 || r.height < 44)).map(([t, r]) => [t, r.width, r.height]))));
      const bag = () => page.evaluate(() => { const { player: p, items } = window.__ph3d.api.state; return JSON.stringify([p.materials.old_king_barbel, p.fishSizes, items.find((i) => i.typeId === 'long_tank').shown]); });
      console.log('in ', await bag());
      await press('.sb-slot[data-slot="0"]', 1200); await shot('7-one-out'); console.log('out', await bag());
      await page.keyboard.press('Escape'); await wait(1200); await shot('8-after');
      await hide(true); await look('9-tank-own', ['long_tank'], 0); await look('9-tank-own-180', ['long_tank'], 180); await hide(false);
      await page.evaluate(() => window.__ph3d.rig.faceYaw(0));
    }
  }
  if (ONLY.includes('book')) {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^Book/.test(x.getAttribute('aria-label') ?? x.title ?? '') || x.textContent.trim() === 'Book')?.click());
    await wait(1200);
    await page.evaluate(() => [...document.querySelectorAll('.book-panel button')].find((x) => /^Fish/.test(x.title || x.textContent.trim()))?.click());
    await wait(1200); await shot('b1-book');
    if (TWELVE) for (const n of [6, 7]) { for (let i = 0; i < 1; i++) await page.evaluate(() => { const b = [...document.querySelectorAll('.book-panel button')].filter((x) => /page|next|previous/i.test(x.getAttribute('aria-label') ?? '')); b[0]?.click(); }); await wait(3500); await shot(`b-page-${n}`); }
    const c = page.locator('.fish-card:not(.unseen)').first();
    if (await c.count()) { await c.click(); await wait(2500); await shot('b2-fish'); }
    await page.keyboard.press('Escape'); await wait(300); await page.keyboard.press('Escape'); await wait(500);
  }
  if (ONLY.includes('catch')) {
    await page.evaluate(() => { const { api } = window.__ph3d; api.state = { ...api.state, player: { ...api.state.player, gear: ['mithril_rod'] } }; return window.__ph3d.places.enterPark(); });
    await wait(6000);
    await page.evaluate(async () => { const { api, me } = window.__ph3d; const path = await api.walk({ x: 272, y: 48 }).catch(() => null); if (path) me.follow(path, null, false); });
    await wait(6000);
    const FISH = (process.env.FISH ?? (TWELVE ? NEW.map((id) => `${id}:max`).join() : 'reed_minnow:6,copper_trout:max,mirage_koi:40,old_king_barbel:max')).split(',');
    for (const one of FISH) {
      const [id, len] = one.split(':');
      const at = await page.evaluate(([W, H]) => { const { rig, me } = window.__ph3d; for (const [x, y] of [[330, 120], [300, 112], [300, 128], [360, 110]]) { const v = me.c.root.position.clone().set(x / 32, -0.14, y / 32); const p = rig.toScreen(v); if (p.x > 40 && p.x < W - 40 && p.y > 90 && p.y < H - 150) return { x: p.x, y: p.y }; } return { x: W * 0.4, y: H * 0.6 }; }, [W, H]);
      await tap(at.x, at.y); await wait(700); await shot(`c-${id}-tap`);
      console.log(id, JSON.stringify(at), await page.evaluate(() => JSON.stringify([window.__ph3d.me.pos, window.__ph3d.lake.fishDebug(), window.__ph3d.api.state.player.gear, [...document.querySelectorAll('.toast')].map((t) => t.textContent)])));
      const hold = page.getByText('Hold rod').first();
      if (await hold.isVisible().catch(() => false)) { { const b = await hold.boundingBox(); await tap(b.x + b.width / 2, b.y + b.height / 2); await wait(900); } await wait(900); }
      for (let n = 0; n < 6 && !(await page.evaluate(() => window.__ph3d.lake.fishDebug()?.phase)); n++) { await tap(at.x + n * 8, at.y - n * 6); await wait(1800); }
      await page.evaluate(async (f) => { if (window.__ph3d.api.fish) window.__ph3d.api.fish.catchId = f; await (await import('/src/three/fx/fishModels3d.ts')).loadFish(f); }, id); // before its model is fetched
      await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase === 'bite', null, { timeout: 40000, polling: 'raf' }).catch(async () => { await shot(`c-${id}-nocast`); console.log('no cast', id); });
      await wait(200);
      const r = await page.locator('.fish-go').first().boundingBox();
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse.down(); await page.mouse.up();
      let held = false;
      for (let n = 0; n < 1500; n++) {
        const s = await page.evaluate(({ id, len }) => {
          const { api, lake } = window.__ph3d; const d = lake.fishDebug(); const f = api.fish;
          if (f && d?.phase === 'reel') { const t = window.__fish ??= {}; const type = t[id] ??= (() => { const m = { copper_trout: ['rare', 55], reed_minnow: ['common', 12], mirage_koi: ['ultra_rare', 80], old_king_barbel: ['legendary', 200], pincushion_puffer: ['ultra_rare', 45], bootfish: ['ultra_rare', 46], pearl_angler: ['ultra_rare', 95], bumble_angelfish: ['ultra_rare', 32], veil_ghostfish: ['ultra_rare', 60], dragonfin: ['ultra_rare', 70], knightfin: ['ultra_rare', 80], squire_swordfish: ['ultra_rare', 200], cask_carp: ['legendary', 140], big_tipper: ['legendary', 120], rainbow_wrasse: ['legendary', 110], nightsky_betta: ['legendary', 95] }[id]; return m; })(); f.catchId = id; delete f.chest; f.cm = Number(len); f.rank = type[0]; if (len === 'max') f.cm = type[1]; if (!/common|^rare/.test(type[0])) { f.fishPos = f.boxPos; f.tension = 0; } }
          return d ? { phase: d.phase, box: f?.boxPos, vel: f?.boxVel, fish: f?.fishPos, tension: f?.tension ?? 0 } : null;
        }, { id, len });
        if (!s || s.phase === 'done') break;
        if (s.phase === 'reel') { const want = s.box + (s.vel ?? 0) * 0.15 < s.fish && s.tension < 0.6; if (want !== held) { await page.mouse[want ? 'down' : 'up'](); held = want; } }
        await wait(40);
      }
      if (held) await page.mouse.up();
      await wait(350); await shot(`c-${id}-leap`);
      await page.waitForSelector('.catch-show', { timeout: 12000 }).catch(() => console.log('no card', id));
      await wait(1500); await shot(`c-${id}-held`);
      console.log(id, await page.evaluate(() => [document.querySelector('.catch-show')?.innerText.replace(/\n/g, ' | '), window.__ph3d.api.state.items.filter((i) => i.typeId.startsWith('bigcatch') && i.roomId === null).map((i) => i.typeId).join()].join(' >> ')));
      await tap(W / 2, 200); await wait(2500);
    }
  }
} finally {
  await browser.close();
}
