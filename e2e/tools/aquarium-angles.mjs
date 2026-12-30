// LOOK (30 Dec): the five aquariums with fish in a hotel room at 360 x 780, each from the four quarter views the player has, close and at the normal zoom.
// Usage: PORT=5971 OUT=<dir> [TAG=new] node e2e/tools/aquarium-angles.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const { PORT = '5971', OUT = 'test-results/aquariums', TAG = 'new' } = process.env;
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
  await page.evaluate(async () => {
    const { api, places, view, rig } = window.__ph3d;
    const room = api.state.rooms.find((r) => r.kind === 'hotel');
    await places.open(room.id); await new Promise((r) => setTimeout(r, 3000));
    const s = api.state;
    const put = (i, typeId, x, y, ids) => ({ uid: s.nextUid + 500 + i, typeId, ownerId: s.player.id, roomId: room.id, x, y, facing: 'down', onItemUid: null, shown: { ids } });
    const items = [put(0, 'long_tank', 224, 160, ['cask_carp', 'nightsky_betta', 'big_tipper', 'reed_minnow', 'pincushion_puffer']), put(1, 'fish_tank', 128, 192, ['bootfish', 'knightfin', 'mudfin']),
      put(2, 'fish_bowl', 352, 224, ['mirage_koi']), put(3, 'column_tank', 416, 160, ['pearl_angler', 'stripe_pike', 'silver_dace']), put(4, 'porthole_tank', 160, 0, ['copper_trout', 'reed_minnow'])];
    api.commit({ ...s, items: [...s.items.filter((i) => i.roomId !== room.id), ...items], player: { ...s.player, staged: false } });
    view.setItems(api.state.items.filter((i) => i.roomId === room.id));
  });
  await wait(9000);
  await page.screenshot({ path: `${OUT}/${TAG}-room.png` });
  await page.addStyleTag({ content: '#ui, .hud, body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
  for (const [id, yaws] of [['long_tank', [45, 135, 225, 315]], ['fish_tank', [45, 135, 225, 315]], ['fish_bowl', [45, 135, 225, 315]], ['column_tank', [45, 135, 225, 315]], ['porthole_tank', [45, 0, 315]]]) for (const deg of yaws) {
    await page.evaluate(({ id, deg }) => {
      const { rig, view, api } = window.__ph3d, V = rig.camera.position.constructor;
      const p = view.model(api.state.items.find((n) => n.typeId === id && n.roomId).uid).getWorldPosition(new V());
      rig.faceYaw((deg * Math.PI) / 180);
      const w = id === 'long_tank' ? 1.1 : 0.9;
      const pts = [-w, w].flatMap((x) => [0, id === 'column_tank' ? 1.8 : 1.1].map((y) => new V(p.x + x, p.y + y, p.z)));
      window.__hold = setInterval(() => rig.frame(pts, { x: 14, y: 14, w: 332, h: 752 }, 9), 16);
    }, { id, deg });
    await wait(1500);
    await page.screenshot({ path: `${OUT}/${TAG}-${id}-${deg}.png` });
    await page.evaluate(() => clearInterval(window.__hold));
  }
} finally {
  await browser.close();
}
