// The showpieces in the game: the Book's rows, a claim, the dragon and the butler in the tavern from four sides, the kiwi behind the player.
// node e2e/tools/showpieces-look-28dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${port}`)) ws.connectToServer(); });
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const url = `http://localhost:${port}/three.html?e2e&stage=0&notitle&hour=20`;
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const ready = async () => { await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 }); await page.waitForTimeout(3500); };
  await page.goto(url, { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await ready();
  const claimed = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const s = api.state;
    const n = (count) => ({ count, firstSeenAt: 1 });
    const seen = { ...s.player.seen, 'crypttier:5': n(1), 'served:root_ale': n(640), turnip: n(320), coal: n(400), 'felled:tree': n(80) };
    api.commit({ ...s, player: { ...s.player, mineDeepest: 10, seen } });
    return (await api.getTrophies()).filter((r) => r.kind === 'showpiece').map((r) => `${r.id} ${r.state} ${r.found}/${r.total}`);
  });
  console.log('rows', claimed.join(' | '));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /book/i.test(x.getAttribute('aria-label') ?? x.textContent)); b?.click(); });
  await page.waitForTimeout(800);
  if (!(await page.locator('.book-grid').isVisible().catch(() => false))) await page.keyboard.press('b');
  await page.waitForTimeout(800);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^\W*trophies/i.test(x.textContent.trim()) || /trophies/i.test(x.getAttribute('aria-label') ?? ''))?.click());
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const r = [...document.querySelectorAll('.trophy-row')].find((x) => /Tadwell/.test(x.textContent)); r?.querySelector('button')?.click(); r?.click(); });
  await page.waitForTimeout(600);
  await shot('book');
  console.log(JSON.stringify(await page.evaluate(async () => {
    const { api, view } = window.__ph3d;
    const took = [await api.claimTrophy('stone_dragon'), await api.claimTrophy('pet_kiwi')];
    const s = api.state;
    const uid = s.nextUid;
    const put = (typeId, id, x, y) => ({ ...s.items.find((i) => i.typeId === 'chair'), seat: undefined, onItemUid: undefined, uid: id, typeId, roomId: view.room.id, x, y, facing: 'down' });
    const cx = view.room.w / 2; const cy = view.room.h / 2;
    const items = [...s.items.filter((i) => i.typeId !== 'stone_dragon').filter((i) => i.roomId !== view.room.id || Math.abs(i.x - cx) > 130 || Math.abs(i.y - cy) > 60), put('stone_dragon', uid, cx - 40, cy - 16), put('frog_butler', uid + 1, cx + 40, cy)];
    api.commit({ ...s, nextUid: uid + 2, items, player: { ...s.player, companion: 'pet_kiwi' } });
    api.flushSave();
    return { took, room: [view.room.w, view.room.h] };
  })));
  await page.goto(url);
  await ready();
  const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\.glb/.test(n)).map((n) => n.split('/').pop()));
  console.log('files', loaded.join(' '));
  await page.evaluate(() => window.__ph3d.me?.place?.(window.__ph3d.view.room.w / 64, window.__ph3d.view.room.h / 64 + 2));
  for (const i of [0, 1, 2, 3]) {
    await shot(`room-${i * 90}`);
    await page.evaluate(() => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + Math.PI / 2); });
    await page.waitForTimeout(1200);
  }
  await page.keyboard.down('d'); await page.waitForTimeout(900); await shot('kiwi-walk'); await page.keyboard.up('d');
  await page.waitForTimeout(900); await shot('kiwi-idle');
  await page.keyboard.press('i'); await page.waitForTimeout(1500); await shot('bag');
  // Its breath off, then back into the bag; then a butler that was never loaded here is placed from the bag.
  await page.keyboard.press('Escape');
  console.log(JSON.stringify(await page.evaluate(async () => {
    const { api, view } = window.__ph3d;
    const uid = (t) => api.state.items.find((i) => i.typeId === t).uid;
    const off = await api.useItem(uid('stone_dragon'));
    view.setItems(api.state.items);
    await window.__ph3d.me; window.__ph3d.rig.faceYaw(window.__ph3d.rig.yaw);
    return { off: off?.text, dragon: api.state.items.find((i) => i.typeId === 'stone_dragon').on };
  })));
  await page.waitForTimeout(2500); await shot('breath-off');
  console.log(JSON.stringify(await page.evaluate(async () => {
    const { api, view } = window.__ph3d;
    const back = [];
    for (const t of ['stone_dragon', 'frog_butler']) { const r = await api.pickUpItem(api.state.items.find((i) => i.typeId === t).uid); back.push(r?.ok ?? r); }
    view.setItems(api.state.items);
    return { back, bag: api.state.items.filter((i) => ['stone_dragon', 'frog_butler'].includes(i.typeId)).map((i) => [i.typeId, i.roomId]) };
  })));
  await page.keyboard.press('i'); await page.waitForTimeout(1500); await shot('bag-both');
  console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
} finally {
  await browser.close();
}
