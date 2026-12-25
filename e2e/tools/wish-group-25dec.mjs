// A GROUP WITH A WISH (25 Dec): the note by the door, the card (missing, then ready), the visit and the thanks, in the real client.
// node e2e/tools/wish-group-25dec.mjs <port> <outdir>   (VP=WxH, default 360x780)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5467';
const out = process.argv[3] ?? 'tools/out/wish-group';
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const press = (l) => (touch ? l.tap() : l.click());
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
const report = {};
/** Where the note is on screen (its disc or the post). */
const noteAt = () => page.evaluate(() => {
  const { rig, scene, stage } = window.__ph3d;
  let post = null;
  (scene ?? stage.scene).traverse((o) => { if (o.name === 'wish-note') post = o; });
  if (!post) return null;
  const p = post.position.clone();
  p.y += 0.7;
  return rig.toScreen(p);
});
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await press(page.getByText('Open my tavern', { exact: true }));
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2000);
  report.keys = await page.evaluate(() => Object.keys(window.__ph3d));
  report.start = await page.evaluate(async () => {
    const api = window.__ph3d.api;
    const s = api.state;
    let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    const mine = (typeId) => ({ uid: uid++, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    api.commit({
      ...s,
      player: { ...s.player, staged: false, seen: { ...s.player.seen, 'served:root_ale': { count: 60, firstSeenAt: 1 } } },
      items: [...s.items, mine('lamp'), mine('chair'), mine('chair'), mine('chair')],
      tavern: { ...s.tavern, renown: 1600, open: false, taps: s.tavern.taps.map((t) => ({ ...t, mugs: 2 })) },
    });
    api.emitTavern?.({ t: 'guests', guests: api.state.tavern.guests });
    return { taps: api.state.tavern.taps, view: await api.getWishGroup(), items: s.items.map((i) => `${i.typeId}@${i.x},${i.y}`) };
  });
  await page.waitForTimeout(2500);
  await shot('1-note');
  for (const yaw of [90, 180, 270, 0]) {
    await page.evaluate((d) => { const { rig } = window.__ph3d; rig.faceYaw((d * Math.PI) / 180); }, yaw);
    await page.waitForTimeout(900);
    if (yaw) await shot(`1-note-yaw${yaw}`);
  }
  report.noteAt = await noteAt();
  const n = report.noteAt;
  if (touch) await page.touchscreen.tap(n.x, n.y);
  else await page.mouse.click(n.x, n.y);
  const card = page.locator('.wish-group-panel:visible');
  await card.waitFor({ timeout: 8000 });
  await page.waitForTimeout(700);
  await shot('2-card');
  report.card = await card.innerText();
  report.buttons = await card.locator('button').evaluateAll((bs) => bs.map((b) => [b.textContent, Math.round(b.getBoundingClientRect().height), b.disabled]));
  report.scroll = await card.locator('.panel-body').evaluate((b) => [b.scrollHeight, b.clientHeight]);
  await press(card.locator('.wish-place').first());
  await page.waitForTimeout(1200);
  report.placing = await page.evaluate(() => window.__ph3d.build.busy);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  // The rest straight through the GameAPI: a candle stand, two more chairs at the table, a full tap.
  report.placed = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const bag = (t) => api.state.items.find((i) => i.roomId === null && i.typeId === t);
    const table = api.state.items.find((i) => i.typeId === 'table');
    const seats = async () => (await api.getWishGroup()).needs.find((n) => n.kind === 'seats').have;
    const tries = [];
    for (let dx = -64; dx <= 96; dx += 16) for (let dy = -64; dy <= 64; dy += 16) for (const facing of ['left', 'right', 'up', 'down']) tries.push({ dx, dy, facing });
    for (const t of tries) {
      const chair = bag('chair');
      const had = await seats();
      if (!chair || had >= 3) break;
      const r = await api.placeItem(chair.uid, { center: { x: table.x + t.dx, y: table.y + t.dy }, facing: t.facing, snap: true });
      const on = api.state.items.find((i) => i.uid === chair.uid).roomId !== null;
      if (on && (await seats()) <= had) await api.pickUpItem?.(chair.uid);
      void r;
    }
    for (let x = 32; x < 400 && bag('lamp'); x += 32) await api.placeItem(bag('lamp').uid, { center: { x, y: 330 }, facing: 'down', snap: true });
    const s = api.state;
    api.commit({ ...s, tavern: { ...s.tavern, taps: s.tavern.taps.map((t) => ({ ...t, mugs: 6 })) } });
    window.__ph3d.view.setItems(await api.getItems());
    window.__ph3d.build.setItems(await api.getItems());
    api.emitTavern({ t: 'guests', guests: api.state.tavern.guests });
    return { items: api.state.items.filter((i) => ['chair', 'lamp'].includes(i.typeId)).map((i) => [i.typeId, i.roomId, i.x, i.y, i.facing]), view: await api.getWishGroup() };
  });
  // The rank-up toast of this made-up save goes first.
  const collect = page.getByText('Collect', { exact: true });
  if (await collect.count()) await press(collect.first()).catch(() => {});
  await page.waitForTimeout(7000);
  await shot('3-ready-note');
  await page.evaluate(() => window.__ph3d.tavern.wish.open());
  await card.waitFor();
  await page.waitForTimeout(600);
  await shot('4-ready');
  await press(card.locator('.wish-come'));
  await page.waitForTimeout(2500);
  await shot('5-coming');
  report.waiting = await page.evaluate(async () => (await window.__ph3d.api.getWishGroup()).coming);
  // An ordinary guest may still sit there: serve them, as a player would.
  for (let i = 0; i < 40 && !(await page.evaluate(async () => (await window.__ph3d.api.getWishGroup()).here)); i++) {
    await page.evaluate(async () => {
      const { api } = window.__ph3d;
      const g = api.state.tavern.guests.find((x) => x.phase === 'order');
      if (g) {
        const s = api.state;
        api.commit({ ...s, tavern: { ...s.tavern, tray: [{ item: g.order.item }] } });
        await api.carryHeld(g.id);
      }
    });
    await page.waitForTimeout(2500);
  }
  await page.waitForTimeout(1500);
  await shot('5b-walking-in');
  report.guests = await page.evaluate(() => window.__ph3d.api.state.tavern.guests.map((g) => [g.id, g.phase, g.wishGroup]));
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.filter((g) => g.wishGroup && g.phase === 'order').length === 3, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await shot('6-seated');
  await page.evaluate(() => window.__ph3d.tavern.wish.open());
  await page.waitForTimeout(800);
  await shot('7-inside-card');
  await page.locator('.wish-group-panel button[title*="lose"], .wish-group-panel .panel-close').first().click().catch(() => page.keyboard.press('Escape'));
  report.before = await page.evaluate(() => ({ renown: window.__ph3d.api.state.tavern.renown, gems: window.__ph3d.api.state.player.wallet }));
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
  await page.waitForTimeout(4200);
  await shot('8-thanks');
  report.toast = await page.locator('.toast:visible').allInnerTexts();
  report.after = await page.evaluate(async () => ({ renown: window.__ph3d.api.state.tavern.renown, seen: Object.entries(window.__ph3d.api.state.player.seen).filter(([k]) => k.startsWith('wishgroup')), next: await window.__ph3d.api.getWishGroup() }));
} catch (e) {
  report.fail = String(e);
  await shot('fail').catch(() => {});
}
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
