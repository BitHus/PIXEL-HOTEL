// THE HOUSE AT A GLANCE (THE TAVERN LOOP, 23 Dec): the food counter with piles and a dry plate from four sides, the slate on the Bar panel,
// the ripe mark over the cellar door, the seals on the keg racks. node e2e/tools/house-glance-23dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5391', out = 'tools/out/house-glance'] = process.argv.slice(2);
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
const report = {};
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2000);
  report.setup = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, wallet: { ...api.state.player.wallet, gems: 90000 } } });
    const cellar = api.state.rooms.find((r) => r.kind === 'cellar');
    const s = api.state;
    const taken = new Set(s.items.map((i) => i.onItemUid));
    const bar = s.items.filter((i) => i.typeId === 'bar' && !taken.has(i.uid)).at(-1);
    const uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    const tap = s.items.find((i) => i.typeId === 'tap_stand');
    const rack = s.items.find((i) => i.typeId === 'keg_rack');
    const old = Date.now() - 30 * 24 * 3600e3;
    api.commit({ ...s, items: [...s.items, { ...bar, uid, typeId: 'food_counter', facing: 'down', onItemUid: bar.uid }],
      tavern: { ...s.tavern, taps: [{ standUid: tap.uid, slot: 0, drink: 'root_ale', mugs: 2 }],
        stash: [{ pieceUid: uid, slot: 0, dish: 'roasted_turnip', plates: 6 }, { pieceUid: uid, slot: 1, dish: 'potato_stew', plates: 3 }, { pieceUid: uid, slot: 3, dish: 'grilled_perch', plates: 1 }],
        lastLoaded: { ...s.tavern.lastLoaded, [`stash:${uid}:2`]: 'carrot_soup' },
        casks: rack ? [{ rackUid: rack.uid, slot: 0, drink: 'root_ale', mugs: 6, startedAt: old }, { rackUid: rack.uid, slot: 1, drink: 'root_ale', mugs: 6, startedAt: Date.now() }] : [] } });
    return { cellar: cellar?.id ?? null, rack: rack?.uid ?? null };
  });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view?.items.some((i) => i.typeId === 'food_counter'), null, { timeout: 90000 });
  await page.waitForTimeout(3500);
  await shot('0-room');
  for (const [i, yaw] of [45, 135, 225, 315].entries()) {
    await page.evaluate(({ yaw, w, h }) => {
      const { view, rig } = window.__ph3d;
      const p = view.topOf(view.items.find((i) => i.typeId === 'food_counter').uid);
      rig.faceYaw((yaw * Math.PI) / 180);
      const at = (x, y, z) => { const q = p.clone(); q.x += x; q.y += y; q.z += z; return q; };
      rig.frame([at(-0.7, -0.6, -0.7), at(0.7, 0.5, 0.7)], { x: 20, y: h * 0.25, w: w - 40, h: h * 0.4 }, 6);
    }, { yaw, w: vw, h: vh });
    await page.waitForTimeout(700);
    await shot(`1-yaw${i}`);
  }
  await page.evaluate(() => window.__ph3d.rig.faceYaw(Math.PI / 4));
  await page.waitForTimeout(500);
  await page.evaluate(({ w, h }) => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(view.items.find((i) => i.typeId === 'register').uid).clone();
    const low = p.clone(); low.y -= 1.5;
    rig.frame([p, low], { x: 20, y: h * 0.25, w: w - 40, h: h * 0.4 }, 2);
  }, { w: vw, h: vh });
  await page.waitForTimeout(1500); // the camera eases home: measure where the till is now
  const till = await page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(view.items.find((i) => i.typeId === 'register').uid).clone();
    p.y -= 0.2;
    return rig.toScreen(p);
  });
  await (touch ? page.touchscreen.tap(till.x, till.y) : page.mouse.click(till.x, till.y));
  await page.locator('.menu-panel:visible').waitFor({ timeout: 10000 });
  await page.waitForTimeout(700);
  report.slate = await page.locator('.slate-col').evaluateAll((n) => n.map((b) => `${b.getAttribute('aria-label')} [${Math.round(b.offsetWidth)}x${Math.round(b.offsetHeight)}]`));
  await shot('3-slate');
  await page.locator('.slate-low').click();
  await page.waitForTimeout(600);
  report.lowOpens = await page.locator('.ui-panel:visible .panel-title, .stash-panel:visible, .taps-panel:visible').evaluateAll((n) => n.map((x) => x.className));
  await shot('3b-low');
  await page.locator('.stash-panel:visible .panel-close, .taps-panel:visible .panel-close').first().click();
  await page.waitForTimeout(500);
  const again = await page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(view.items.find((i) => i.typeId === 'register').uid).clone();
    p.y -= 0.2;
    return rig.toScreen(p);
  });
  await (touch ? page.touchscreen.tap(again.x, again.y) : page.mouse.click(again.x, again.y));
  await page.locator('.slate-ripe:visible').click();
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 }).catch(() => (report.noCellar = true));
  await page.waitForTimeout(2500);
  await shot('4-cellar');
} catch (e) {
  report.fail = String(e);
  await shot('fail');
}
console.log(JSON.stringify({ ...report, errors }, null, 1));
await browser.close();
