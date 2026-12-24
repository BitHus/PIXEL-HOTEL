// FURNITURE ROUND 24 DEC: your hotel room and the kitchen with the common home pieces, 360 x 780, same camera before and after.
// node e2e/tools/furn2-24dec.mjs <port> <outdir> [room,kitchen,hall] [yaws]   (a turn = the C key held, about a quarter)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5473', out = 'tools/out/furn2', only = 'room,kitchen,hall', yawArg = '0,90,180,270'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const yaws = yawArg.split(',');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && /shader|webgl/i.test(m.text()) && errors.push(m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 90000 });
await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
// Pieces go in as plain items on cells (x, y = bottom middle of the footprint, 32 px a cell).
const dress = (kind, list) => page.evaluate(({ kind, list }) => {
  const { api } = window.__ph3d;
  const s = api.state;
  const room = s.rooms.find((r) => r.kind === kind);
  const items = [...s.items];
  let uid = s.nextUid;
  for (const [typeId, x, y, facing = 'down'] of list) items.push({ uid: uid++, typeId, ownerId: s.player.id, roomId: room.id, x: x * 32, y: y * 32, facing, onItemUid: null });
  api.commit({ ...s, items, nextUid: uid });
  return { w: room.w, h: room.h, items: items.filter((i) => i.roomId === room.id).map((i) => [i.typeId, i.x / 32, i.y / 32, i.facing]) };
}, { kind, list });
const turns = async (name) => {
  for (const [i, y] of yaws.entries()) {
    if (i) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900); }
    await page.screenshot({ path: `${out}/${name}-${y}.png` });
  }
};
try {
  if (only.includes('room')) {
    const got = await dress('hotel', [
      ['bed', 3, 4], ['nightstand', 5.5, 2], ['desk', 8, 2], ['bookshelf', 11, 2], ['plant', 13.5, 2], ['blanket_chest', 3, 5.5],
      ['chair', 8, 3, 'up'], ['writing_desk', 5, 9], ['washstand', 1.5, 8, 'right'], ['potted_flowers', 9.5, 9], ['coat_rack', 14.5, 3], ['linen_press', 8, 7],
    ]);
    if (process.env.LOG) console.log(JSON.stringify(got));
    await page.evaluate(() => window.__ph3d.places.goPlace('hotel'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'hotel', null, { timeout: 25000 });
    await page.waitForTimeout(3500);
    await turns('room');
  }
  if (only.includes('kitchen') || only.includes('hall')) {
    const got = await dress('shop', only.includes('hall') ? [['shelf', 3, 12], ['pantry', 6, 12], ['waiting_bench', 9.5, 12], ['bookshelf', 13, 12], ['crate', 3, 14], ['display_case', 6, 14.5], ['wine_rack', 9, 14.5], ['plank_table', 12, 15]] : []);
    if (process.env.LOG) console.log(JSON.stringify(got));
    await page.evaluate((k) => {
      const { view, api } = window.__ph3d;
      view.setItems(api.state.items);
      const { me } = window.__ph3d;
      const p = k ? { x: 14 * 32, y: 7.4 * 32 } : { x: 8 * 32, y: 13.2 * 32 };
      if (me.teleport) me.teleport(p); else if (me.place) me.place(p); else Object.assign(me.pos, p);
    }, only.includes('kitchen'));
    await page.waitForTimeout(2500);
    await turns(only.includes('hall') ? 'hall' : 'kitchen');
  }
} catch (e) { console.log('ERR', String(e).slice(0, 600)); await page.screenshot({ path: `${out}/err.png` }); }
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
