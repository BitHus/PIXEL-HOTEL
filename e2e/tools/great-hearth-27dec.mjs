// THE GREAT HEARTH (level 75) in the game: takes the gift through the level card, puts the piece in the tavern and looks at it from four sides, near and lit / banked.
// node e2e/tools/great-hearth-27dec.mjs <port> <outdir>   (VP=WxH, LVL=1: through the level card, TYPE=stone_fireplace: another piece on the same spot, AT=x,y: from there on)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5488', out = 'tools/out/great-hearth'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}-${vw}.png` });
const type = process.env.TYPE ?? 'great_hearth';
const [ax, ay] = (process.env.AT ?? '48,0').split(',').map(Number);
const wait = (ms) => page.waitForTimeout(ms);
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  // Level 75 with every other gift taken: the card shows only this one.
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    const claimed = Array.from({ length: 99 }, (_, i) => `level:${i + 2}`).filter((c) => c !== 'level:75');
    api.commit({ ...s, player: { ...s.player, staged: false, level: 75, xp: 9e6 }, quests: { ...s.quests, claimed: [...s.quests.claimed, ...claimed] } });
  });
  if (process.env.LVL) {
    await page.locator('.hud3d-lv').first().click();
    await wait(900);
    await shot('card');
    await page.getByRole('button', { name: /^Take/ }).first().click();
    await wait(900);
    await shot('taken');
    await page.keyboard.press('Escape');
  } else await page.evaluate(() => window.__ph3d.api.claimLevelGifts());
  // The first spot against the back wall that the rules allow.
  console.log(JSON.stringify(await page.evaluate(async ({ type, ax, ay }) => {
    const { api, view, build, me } = window.__ph3d;
    let it = api.state.items.find((i) => i.typeId === 'great_hearth');
    if (!it) return 'no gift';
    if (type !== it.typeId) { api.commit({ ...api.state, items: api.state.items.map((i) => (i.uid === it.uid ? { ...i, typeId: type } : i)) }); it = api.state.items.find((i) => i.uid === it.uid); }
    let done = null;
    for (let y = ay; y <= 320 && !done; y += 16) for (let x = ax; x <= 640 && !done; x += 16) {
      const r = await api.placeItem(it.uid, { center: { x, y }, facing: 'down', snap: true });
      if (r) done = api.state.items.find((i) => i.uid === it.uid);
    }
    view.setItems(api.state.items);
    build.setItems(api.state.items);
    if (!done) return 'no room';
    const path = await api.walk({ x: done.x + 40, y: done.y + 28 });
    if (path) me.follow(path, null, false);
    window.__uid = done.uid;
    return [done.x, done.y, done.facing, done.roomId];
  }, { type, ax, ay })));
  await wait(5000);
  /** The piece in the middle of the picture. */
  const centre = () => page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const m = view.model(window.__uid);
    const v = m.localToWorld(m.position.clone().set(0, 1.2, 0)).project(rig.camera);
    rig.pan(innerWidth / 2 - ((v.x + 1) / 2) * innerWidth, innerHeight * 0.45 - ((1 - v.y) / 2) * innerHeight, true);
  });
  await centre();
  await wait(900);
  await shot('room');
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1.7));
  for (let i = 0; i < 4; i++) {
    await wait(500);
    await centre();
    await wait(700);
    await shot(`near-${i}`);
    await page.keyboard.down('c');
    await wait(1000);
    await page.keyboard.up('c');
  }
  await page.evaluate(async () => {
    const { api, view, build } = window.__ph3d;
    await api.useItem(window.__uid);
    view.setItems(api.state.items);
    build.setItems(api.state.items);
  });
  await wait(900);
  await centre();
  await wait(900);
  await shot('banked');
  await page.keyboard.press('i');
  await wait(1200);
  await shot('bag');
} catch (e) {
  errors.push(String(e));
  await shot('fail');
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
