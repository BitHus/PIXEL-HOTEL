// MOVING THE VIEW IN BUILD MODE (24 Dec): real touches (CDP) at 360x780 in the tavern, the hotel room, the cellar and on the land, then mouse + WASD.
// node e2e/tools/build-view-24dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5497', out = 'tools/out/build-view'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
const report = {};
const open = async (w, h, touch) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  // Spare wall and floor pieces in the bag.
  await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const s = api.state;
    let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    const add = ['banner', 'banner', 'banner', 'mounted_fish', 'mounted_fish', 'mounted_fish', 'mounted_fish', 'mounted_fish', 'mounted_fish'].map((typeId) => ({ uid: uid++, ownerId: s.items[0].ownerId, roomId: null, typeId, facing: 'down', onItemUid: null, x: 0, y: 0 }));
    api.commit({ ...s, items: [...s.items, ...add], nextUid: Math.max(s.nextUid ?? 0, uid + 1), player: { ...s.player, staged: false, level: 20, materials: { ...s.player.materials, root_ale: 20, dirt: 30 }, wallet: { ...s.player.wallet, gems: 90000 } } });
    window.__ph3d.build.setItems(await api.getItems());
  });
  await page.waitForTimeout(2500);
  return page;
};

/** Where the middle of the screen looks (world units), whether the avatar stands still, the walk state. */
const look = (page) => page.evaluate(() => {
  const { rig, me, realm, build } = window.__ph3d;
  const p = rig.camera.position;
  return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), me: [+me.pos.x.toFixed(0), +me.pos.y.toFixed(0)], on: build.build.on, ghost: build.placer.active, free: rig.freeLooking };
});
const moved = (a, b) => +Math.hypot(a.x - b.x, a.z - b.z).toFixed(2);

try {
  const page = await open(360, 780, true);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, id) => ({ x: p[0], y: p[1], id })) });
  const swipe = async (a, b, { rest = 0, ms = 260, hold = 0, up = true } = {}) => {
    await touch('touchStart', [a]);
    if (rest) await page.waitForTimeout(rest);
    const n = Math.max(4, Math.round(ms / 16));
    for (let i = 1; i <= n; i++) {
      await touch('touchMove', [[a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]]);
      await page.waitForTimeout(16);
    }
    if (hold) await page.waitForTimeout(hold);
    if (up) await touch('touchEnd', []);
  };
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  /** The screen middle of a placed piece in clear view, not covered by the HUD; picked by a real ray. */
  const pieceAt = () => page.evaluate(() => {
    const { view, rig, build } = window.__ph3d;
    for (const it of view.items) {
      const top = view.topOf(it.uid);
      if (!top || it.uid === build.menu.uid) continue;
      const s = rig.toScreen(top.clone().setY(top.y * 0.5));
      if (s.x < 60 || s.x > 290 || s.y < 200 || s.y > 560 || document.elementFromPoint(s.x, s.y)?.tagName !== 'CANVAS') continue;
      const probe = build.press({ x: s.x, y: s.y });
      build.release({ x: s.x, y: s.y }, false, true);
      if (probe) return { uid: it.uid, type: it.typeId, x: s.x, y: s.y };
    }
    return null;
  });
  const where = (uid) => page.evaluate((uid) => { const i = window.__ph3d.api.state.items.find((i) => i.uid === uid); return [i.roomId, i.x, i.y, i.wallSide ?? '']; }, uid);

  const room = async (name) => {
    const r = (report[name] = {});
    await page.evaluate(() => window.__ph3d.build.build.set(true));
    await page.waitForTimeout(300);
    const a = await look(page);
    await swipe([300, 420], [120, 420], { rest: 500 });
    await page.waitForTimeout(500);
    const b = await look(page);
    r.restedDrag = moved(a, b);
    await page.waitForTimeout(4600);
    r.snapBackWhileBuilding = moved(b, await look(page));
    const p = await pieceAt();
    if (p) {
      const at = await where(p.uid);
      const c = await look(page);
      await swipe([p.x, p.y], [p.x + 60, p.y + 30]);
      await page.waitForTimeout(500);
      r.dragOnPiece = { type: p.type, view: moved(c, await look(page)), pieceStays: String(at) === String(await where(p.uid)) };
    }
    const q = await pieceAt();
    if (q) {
      await swipe([q.x, q.y], [q.x + 30, q.y + 20], { rest: 420, up: false });
      r.holdDragMoves = await page.evaluate(() => window.__ph3d.build.placer.active);
      await touch('touchEnd', []);
      await page.waitForTimeout(400);
      await page.evaluate(() => window.__ph3d.build.menu.close());
    }
    // A wall piece from the bag: place it, look the other way, place the next, all in build mode.
    r.started = await page.evaluate(() => window.__ph3d.build.startPlacing(window.__ph3d.view.room.kind === 'shop' ? 'banner' : 'mounted_fish'));
    await page.waitForTimeout(1700);
    if (r.started) {
      const g = () => page.evaluate(() => {
        const { build, rig } = window.__ph3d;
        const s = build.placer.dragAnchor && rig.toScreen(build.placer.dragAnchor);
        return s && { x: s.x, y: s.y, ok: build.placer.valid, at: [build.placer.planned?.x, build.placer.planned?.y] };
      });
      const g0 = await g();
      const c = await look(page);
      await shot(`${name}-1-ghost`);
      await swipe([g0.x, g0.y], [350, g0.y], { up: false });
      const g1 = await g();
      await page.waitForTimeout(900);
      const g2 = await g();
      r.edgeScroll = { view: moved(c, await look(page)), from: g0.at, atEdge: g1.at, after: g2.at };
      await shot(`${name}-2-edge`);
      await touch('touchEnd', []);
      const e = await look(page);
      const g3 = await g();
      await page.waitForTimeout(500);
      r.afterDrop = moved(e, await look(page));
      const uid = await page.evaluate(() => window.__ph3d.build.placer.uid);
      await swipe([60, 560], [230, 560]);
      await page.waitForTimeout(500);
      r.lookWithGhost = moved(e, await look(page));
      r.ghostKept = String((await g())?.at) === String(g3.at);
      r.placed = [uid, g2.ok];
      // The owner's case: a tap on a clear bit of wall, Place, look on, the next one. Never out of build mode.
      const wall = () => page.evaluate(() => {
        const { build } = window.__ph3d;
        for (let y = 220; y < 540; y += 14) for (let x = 40; x < 300; x += 14) {
          if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
          build.tap({ x, y });
          if (build.placer.valid) return { x, y };
        }
        return null;
      });
      r.wallSpot = await wall();
      if (r.wallSpot) {
        await page.locator('.float-bar button.ok:visible').first().click();
        await page.waitForTimeout(500);
        const f = await look(page);
        r.placedStillBuilding = { on: f.on, ghost: f.ghost };
        await swipe([300, 480], [150, 470]);
        await page.waitForTimeout(500);
        r.lookedOn = moved(f, await look(page));
        r.second = await page.evaluate(() => window.__ph3d.build.startPlacing(window.__ph3d.view.room.kind === 'shop' ? 'banner' : 'mounted_fish'));
        await page.waitForTimeout(1600);
        r.secondFits = (await g())?.ok;
        await shot(`${name}-2b-second`);
      }
      await page.evaluate(() => window.__ph3d.build.placer.cancel());
    }
    // Two fingers that land on furniture.
    const t = await pieceAt();
    if (t) {
      const c = await look(page);
      await touch('touchStart', [[t.x, t.y]]);
      await page.waitForTimeout(40);
      await touch('touchStart', [[t.x, t.y], [t.x + 60, t.y + 60]]);
      for (let i = 1; i <= 12; i++) {
        await touch('touchMove', [[t.x - i * 6, t.y], [t.x + 60 - i * 6, t.y + 60]]);
        await page.waitForTimeout(16);
      }
      await touch('touchEnd', []);
      await page.waitForTimeout(300);
      r.twoFingers = moved(c, await look(page));
    }
    const m0 = await look(page);
    r.avatarStood = String(a.me) === String(m0.me);
    await page.evaluate(() => window.__ph3d.build.build.set(false));
    await page.waitForTimeout(1500);
    r.offNow = moved(m0, await look(page));
    await page.waitForTimeout(4000);
    r.backAfter = { view: moved(m0, await look(page)), free: (await look(page)).free };
    await shot(`${name}-3-after`);
  };

  await room('tavern');
  await page.evaluate(async () => { await window.__ph3d.api.buildCellar(); });
  await page.evaluate(() => void window.__ph3d.places.goPlace('hotel'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'hotel', null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await room('hotel');
  await page.evaluate(() => void window.__ph3d.places.goPlace('shop'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'shop', null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  report.now = await page.evaluate(() => window.__ph3d.view.room.kind);
  if (report.now === 'cellar') await room('cellar');

  // Your land.
  await page.evaluate(() => window.__ph3d.realm.enter());
  await page.waitForFunction(() => window.__ph3d.realm.active, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  const cam = () => page.evaluate(() => { const c = window.__ph3d.realm.camera?.position ?? window.__ph3d.realm.cam?.camera.position; return c ? { x: c.x, z: c.z } : null; });
  await shot('land-1');
  const l0 = await cam();
  await swipe([285, 250], [120, 300]);
  await page.waitForTimeout(500);
  const l1 = await cam();
  await page.waitForTimeout(5500);
  report.land = { look: moved(l0, l1), backAfterRest: moved(l0, await cam()) };
  await page.touchscreen.tap(38, 750); // the block in the hotbar
  await page.waitForTimeout(400);
  report.land.tool = await page.evaluate(() => window.__ph3d.blocks.selected ?? null);
  await swipe([285, 250], [120, 300]);
  await page.waitForTimeout(5500);
  const l2 = await cam();
  await shot('land-2-looked');
  report.land.staysWithBlock = moved(l0, l2);
  await page.touchscreen.tap(250, 420);
  await page.waitForTimeout(3500);
  await shot('land-3-tapped');

  const pc = await open(1280, 800, false);
  await pc.keyboard.press('b');
  const k0 = await look(pc);
  await pc.keyboard.down('d');
  await pc.waitForTimeout(500);
  await pc.keyboard.up('d');
  await pc.waitForTimeout(300);
  const k1 = await look(pc);
  await pc.mouse.move(700, 520);
  await pc.mouse.down({ button: 'middle' });
  await pc.mouse.move(540, 480, { steps: 8 });
  await pc.mouse.up({ button: 'middle' });
  report.pc = { keys: moved(k0, k1), stood: String(k0.me) === String(k1.me), on: k1.on, middle: moved(k1, await look(pc)) };
  await pc.screenshot({ path: `${out}/pc.png` });
} catch (e) {
  report.failed = String(e);
}
console.log(JSON.stringify({ report, errors }, null, 1));
await browser.close();
