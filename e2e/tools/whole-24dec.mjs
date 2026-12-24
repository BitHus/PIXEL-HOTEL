// THE CELLAR AND THE TAVERN AS ONE WHOLE (24 Dec): the same cameras before and after. Bare and lived-in cellar, tavern, 4 sides, day and evening.
// node e2e/tools/whole-24dec.mjs <port> <outdir> [cellar,tavern] [hours=12,20] [yaws=0,90,180,270]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5493', out = 'tools/out/whole', only = 'cellar,tavern', hours = '12,20', yaws = '0,90,180,270'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
for (const hour of hours.split(',')) {
  const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const url = `http://localhost:${port}/three.html?e2e&stage=0&hour=${hour}`;
  await page.goto(url, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  // The town clock: --hour does not touch the room's light; the tavern's Night switch does (stage.setNight).
  await page.evaluate((n) => window.__ph3d.stage.setNight(n), Number(hour) >= 18);
  const round = async (name) => {
    let at = 0;
    for (const yaw of yaws.split(',').map(Number)) {
      while (at < yaw) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(800); at += 90; }
      await page.screenshot({ path: `${out}/${name}-h${hour}-${yaw}-${vw}.png` });
    }
  };
  if (only.includes('tavern')) { await page.waitForTimeout(4000); await round('tavern'); }
  if (only.includes('cellar')) {
    await page.evaluate(async () => {
      const { api } = window.__ph3d;
      api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, materials: { root_ale: 20 }, wallet: { ...api.state.player.wallet, gems: 90000 } } });
      await api.buildCellar();
    });
    await page.reload();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 40000 });
    await page.evaluate((n) => window.__ph3d.stage.setNight(n), Number(hour) >= 18);
    console.log(JSON.stringify(await page.evaluate(() => { const { view, api } = window.__ph3d; return { room: [view.room.w / 32, view.room.h / 32, view.room.level], items: api.state.items.filter((i) => i.roomId === view.room.id).map((i) => [i.typeId, i.x / 32, i.y / 32, i.facing, i.wallSide]) }; })));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/cellar-in-h${hour}-${vw}.png` });
    // The middle of the room, a little further off: the whole cellar in one picture.
    if (process.env.AT !== 'none') {
      const at = await page.evaluate((p) => { const { rig, view } = window.__ph3d; const v = view.group.position.clone().set(p[0], 0, p[1]); return rig.toScreen(v); }, (process.env.AT ?? '6.5,5.5').split(',').map(Number));
      await (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
    }
    await page.waitForTimeout(3500);
    if (process.env.STATS) console.log(JSON.stringify(await page.evaluate(() => window.__ph3d.stage.renderer.info.render)));
    await page.evaluate((z) => window.__ph3d.rig.zoomBy(z), Number(process.env.ZOOM ?? 0.62));
    await page.waitForTimeout(900);
    await round('cellar');
  }
  await page.context().close();
}
console.log(JSON.stringify({ errors }));
await browser.close();
