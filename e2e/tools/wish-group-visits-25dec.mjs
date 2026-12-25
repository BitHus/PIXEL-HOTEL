// A GROUP WITH A WISH (25 Dec): the visit of each of the three groups at a table with chairs on three sides, from the first view and a quarter
// turn further, plus a toast while the card is open. node e2e/tools/wish-group-visits-25dec.mjs <port> <outdir>   (360x780)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5467';
const out = process.argv[3] ?? 'tools/out/wish-group';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const report = {};
for (const [turn, pieces, big] of [[0, ['long_table', 'lamp'], true], [1, ['long_table', 'barrel'], true], [2, ['long_table', 'hanging_lantern'], true]]) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const shot = (n) => page.screenshot({ path: `${out}/visit${turn}-${n}.png` });
  const r = (report[turn] = { errors });
  try {
    await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await page.getByText('Open my tavern', { exact: true }).tap();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    // A bare hall first: what the card says is missing.
    await page.evaluate((turn) => {
      const { api } = window.__ph3d;
      const s = api.state;
      const seen = { ...s.player.seen, 'served:root_ale': { count: 60, firstSeenAt: 1 }, ...(turn ? { 'wishgroup:turn': { count: turn, firstSeenAt: 1 } } : {}) };
      api.commit({ ...s, player: { ...s.player, staged: false, seen }, tavern: { ...s.tavern, renown: 1600, closed: true, guests: [] } });
      api.emitTavern({ t: 'guests', guests: [] });
    }, turn);
    await page.waitForTimeout(2000);
    const note = await page.evaluate(() => {
      const { rig, stage } = window.__ph3d;
      let post = null;
      stage.scene.traverse((o) => { if (o.name === 'wish-note') post = o; });
      const p = post.position.clone();
      p.y += 0.7;
      return rig.toScreen(p);
    });
    await page.touchscreen.tap(note.x, note.y);
    await page.locator('.wish-group-panel:visible').waitFor({ timeout: 8000 });
    await page.waitForTimeout(500);
    r.missing = await page.locator('.wish-group-panel .wish-rows').innerText();
    r.scroll = await page.locator('.wish-group-panel .panel-body').evaluate((x) => [x.scrollHeight, x.clientHeight]);
    r.toastWhileMissing = await page.locator('.toast:visible').allInnerTexts();
    await shot('missing');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    r.toastBack = await page.locator('.toast:visible').allInnerTexts();
    r.view = await page.evaluate(async ({ turn, pieces, big }) => {
      const { api, view, build } = window.__ph3d;
      const s = api.state;
      const roomId = s.tavern.roomId;
      let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
      const mine = (typeId) => ({ uid: uid++, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
      const hatch = s.items.find((i) => i.typeId === 'serving_hatch');
      const dish = [null, 'grilled_perch', 'potato_stew'][turn];
      const seen = { ...s.player.seen, 'served:root_ale': { count: 60, firstSeenAt: 1 } };
      if (turn) seen['wishgroup:turn'] = { count: turn, firstSeenAt: 1 };
      const swap = big ? ['table', 'chair'] : ['chair'];
      api.commit({
        ...s,
        player: { ...s.player, staged: false, seen },
        items: [...s.items.map((i) => (i.roomId === roomId && swap.includes(i.typeId) ? { ...i, roomId: null } : i)), mine('chair'), mine('chair'), mine('chair'), ...pieces.map(mine)],
        tavern: { ...s.tavern, renown: 1600, closed: true, guests: [], taps: s.tavern.taps.map((t) => ({ ...t, mugs: 6 })), stash: dish ? [{ pieceUid: hatch.uid, slot: 0, dish, plates: 6 }] : [] },
      });
      const bag = (t) => api.state.items.find((i) => i.roomId === null && i.typeId === t);
      const put = async (t, x, y, facing) => { const it = bag(t); if (!it) return false; await api.placeItem(it.uid, { center: { x, y: y - 16 }, facing, snap: true }); return api.state.items.find((i) => i.uid === it.uid).roomId !== null; };
      if (big) await put('long_table', 192, 384, 'down');
      const t = api.state.items.find((i) => i.roomId === roomId && i.typeId === (big ? 'long_table' : 'table'));
      const w = big ? 80 : 48;
      const ok = [await put('chair', t.x - w, t.y, 'right'), await put('chair', t.x + w, t.y, 'left'), await put('chair', t.x, t.y - 32, 'down')];
      for (const p of pieces) for (let y = 288; y < 520 && bag(p); y += 32) for (let x = 32; x < 480 && bag(p); x += 32) if (p !== 'long_table') await put(p, x, y, 'down');
      for (const y of [0, 100, 160]) for (let x = 60; x < 480 && pieces.some(bag); x += 40) for (const p of pieces) if (bag(p)) await put(p, x, y, 'down');
      const items = await api.getItems();
      view.setItems(items);
      build.setItems(items);
      api.emitTavern({ t: 'guests', guests: [] });
      return { chairs: ok, needs: (await api.getWishGroup()).needs.map((n) => [n.label, n.have, n.want, n.ok]) };
    }, { turn, pieces, big: big ?? false });
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__ph3d.tavern.wish.open());
    const card = page.locator('.wish-group-panel:visible');
    await card.waitFor();
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__ph3d.toast('Test message: +5 renown.'));
    await page.waitForTimeout(500);
    r.toastWhileCard = await page.locator('.toast:visible').allInnerTexts();
    await shot('card');
    await card.locator('.wish-come').tap({ timeout: 5000 });
    await page.waitForTimeout(700);
    r.toastAfterCard = await page.locator('.toast:visible').allInnerTexts();
    await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.filter((g) => g.wishGroup && g.phase === 'order').length === 3, null, { timeout: 60000 });
    r.orders = await page.evaluate(() => window.__ph3d.api.state.tavern.guests.map((g) => [g.wishGroup, g.order.item, Math.round(g.x), Math.round(g.y)]));
    for (const [n, yaw] of [['0', Math.PI / 4], ['90', (3 * Math.PI) / 4], ['axis0', 0], ['axis90', Math.PI / 2]]) {
      await page.evaluate((y) => window.__ph3d.rig.faceYaw(y), yaw);
      await page.waitForTimeout(1000);
      await shot(`seated-${n}`);
    }
    await page.evaluate((y) => window.__ph3d.rig.faceYaw(y), Math.PI / 4);
    const before = await page.evaluate(() => window.__ph3d.api.state.tavern.renown);
    for (let i = 0; i < 3; i++) {
      await page.evaluate(async () => {
        const { api } = window.__ph3d;
        const g = api.state.tavern.guests.find((x) => x.wishGroup && x.phase === 'order');
        const s = api.state;
        api.commit({ ...s, tavern: { ...s.tavern, tray: [{ item: g.order.item }] } });
        await api.carryHeld(g.id);
      });
      await page.waitForFunction((n) => window.__ph3d.api.state.tavern.guests.filter((g) => g.wishGroup && g.phase === 'order').length === n, 2 - i, { timeout: 30000 });
    }
    await page.waitForTimeout(3600);
    r.thanks = await page.locator('.toast:visible').allInnerTexts();
    r.renown = [before, await page.evaluate(() => window.__ph3d.api.state.tavern.renown)];
    await shot('thanks');
  } catch (e) {
    r.fail = String(e).slice(0, 400);
    await shot('fail').catch(() => {});
  }
  await ctx.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
