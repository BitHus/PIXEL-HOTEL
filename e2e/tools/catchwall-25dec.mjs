// CATCH WALL (25 Dec): three boards (small, middle and biggest record) on the own room's back wall from four camera sides, then the panel.
// node e2e/tools/catchwall-25dec.mjs <port> <outdir> [tag]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5498', out = 'tools/out/catchwall', tag = 'new'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${tag}-${n}-${vw}.png` });
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const log = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const room = api.state.rooms.find((r) => r.kind === 'hotel');
    await api.enterRoom(room.id);
    const s = api.state;
    const uids = [s.nextUid, s.nextUid + 1, s.nextUid + 2];
    const items = uids.map((uid) => ({ uid, typeId: 'best_catch_plaque', ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }));
    const fishRecords = { mudfin: { cm: 12, g: 0, at: 1 }, lantern_carp: { cm: 48, g: 0, at: 2 }, stripe_pike: { cm: 82, g: 0, at: 3 }, glass_sturgeon: { cm: 160, g: 0, at: 4 } };
    api.commit({ ...s, nextUid: s.nextUid + 3, items: [...s.items, ...items], player: { ...s.player, staged: false, fishRecords } });
    const placed = [];
    for (const [i, uid] of uids.entries()) {
      let ok = false;
      for (let x = 40 + i * 56; x < room.w && !ok; x += 8) for (const y of [-40, -36, -32]) {
        ok = (await api.placeItem(uid, { center: { x, y }, facing: 'down', snap: true }).catch(() => null)) !== null;
        if (ok) break;
      }
      await api.setShown(uid, 0, ['mudfin', 'stripe_pike', 'glass_sturgeon'][i]);
      const it = api.state.items.find((n) => n.uid === uid);
      placed.push(`${it.x},${it.y},${it.roomId}`);
    }
    window.__uids = uids;
    return [room.w, room.h, ...placed];
  });
  console.log(log.join(' | '));
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3500);
  await page.evaluate(() => window.__ph3d.places.open(window.__ph3d.api.state.rooms.find((r) => r.kind === 'hotel').id));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'hotel', null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const walked = await page.evaluate(async () => {
    const { api, me } = window.__ph3d;
    const w = api.state.items.filter((i) => i.typeId === 'best_catch_plaque' && i.roomId !== null);
    window.__uids = w.map((i) => i.uid);
    for (const dy of [56, 72, 96, 120]) {
      const path = await api.walk({ x: w[1].x, y: dy }).catch(() => null);
      if (path) { me.follow(path, null, false); return [w[1].x, dy, w.length]; }
    }
    return 'no path';
  });
  console.log('walk', walked);
  await page.waitForTimeout(5000);
  // Close by first, then back out for the four sides.
  const at = await page.evaluate(() => { const v = window.__ph3d.view.model(window.__uids[1]).localToWorld(window.__ph3d.view.model(window.__uids[1]).position.clone().set(0, 0.55, 0.1)).project(window.__ph3d.stage.camera ?? window.__ph3d.rig.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; });
  const wheel = async (d) => {
    await page.mouse.move(at[0] * vw, at[1] * vh);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, d); await page.waitForTimeout(120); }
    await page.waitForTimeout(1200);
  };
  // A real tap on the board opens the panel.
  await page.mouse.click(at[0] * vw, at[1] * vh);
  await page.waitForTimeout(900);
  console.log('tap opens', await page.locator('.showcase-panel').isVisible());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await wheel(-240);
  await shot('close');
  await wheel(240);
  for (let i = 0; i < 4; i++) {
    await shot(`side-${i}`);
    await page.keyboard.down('c');
    await page.waitForTimeout(1000);
    await page.keyboard.up('c');
    await page.waitForTimeout(900);
  }
  const panel = async (i, n) => {
    await page.evaluate((k) => window.__ph3d.showcase.open(window.__uids[k]), i);
    await page.waitForTimeout(900);
    await shot(n);
  };
  await panel(0, 'panel-small');
  const big = page.locator('.showcase-biggest');
  if (await big.count()) {
    console.log('button', JSON.stringify(await big.boundingBox()), 'low', JSON.stringify(await page.locator('.showcase-panel button').evaluateAll((l) => l.filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.className))));
    await big.click();
    await page.waitForTimeout(700);
    await shot('panel-biggest');
    console.log('shown', await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.items.find((i) => i.uid === window.__uids[0]).shown)));
  }
} catch (e) {
  errors.push(String(e));
  await shot('fail');
}
console.log(JSON.stringify({ errors }));
await browser.close();
