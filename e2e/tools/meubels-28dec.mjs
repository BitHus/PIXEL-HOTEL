// THE OLD TAVERN FURNITURE (28 Dec): the hall with all nine redone pieces and your own doll, same camera before and after.
// node e2e/tools/meubels-28dec.mjs <port> <outdir> <name>     (writes <name>-phone.png, <name>-pc.png and, with TURN=1, <name>-pc-90/180/270.png)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5717', out = 'tools/out/meubels', name = 'new'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [tag, w, h] of [['phone', 360, 780], ['pc', 1280, 800]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  try {
    await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 120000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
    await page.getByText('Open my tavern', { exact: true }).click();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    const got = await page.evaluate(async () => {
      const { api, view, build, tavern: t } = window.__ph3d;
      const s = api.state;
      const roomId = s.tavern.roomId;
      const bar = s.items.filter((i) => i.roomId === roomId && i.typeId === 'bar');
      const row = Math.max(...bar.map((i) => i.y)) / 32;
      const keep = s.items.filter((i) => i.roomId !== roomId || !['chair', 'table', 'bench', 'rug', 'sofa', 'bar_stool'].includes(i.typeId));
      let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
      const x0 = Math.min(...bar.map((i) => i.x)) / 32;
      const add = [['bar_stool', x0 + 1, row + 1, 'up'], ['bar_stool', x0 + 2, row + 1, 'up'], ['rug', x0 + 1.5, row + 5], ['table', x0 + 1, row + 4], ['chair', x0 - 0.5, row + 4, 'right'], ['chair', x0 + 2.5, row + 4, 'left'],
        ['bench', x0 + 5, row + 3], ['table', x0 + 5, row + 4], ['chair', x0 + 4.5, row + 5, 'up'], ['sofa', x0 + 1.5, row + 7], ['bar_stool', x0 + 6.5, row + 6]]
        .map(([typeId, x, y, facing = 'down']) => ({ uid: uid++, typeId, ownerId: s.player.id, roomId, x: x * 32, y: y * 32, facing, onItemUid: null }));
      api.commit({ ...s, items: [...keep, ...add], nextUid: uid, tavern: { ...s.tavern, open: false, guests: [], taps: [0, 1].map((slot) => ({ standUid: s.items.find((i) => i.typeId === 'tap_stand').uid, slot, drink: slot ? 'barley_bitter' : 'root_ale', mugs: slot ? 3 : 5 })) } });
      const items = await api.getItems();
      view.setItems(items); build.setItems(items); t.itemsMoved();
      await t.store.refresh();

      return { row, x0, room: [view.room.w, view.room.h], items: items.filter((i) => i.roomId === roomId).map((i) => [i.typeId, i.x / 32, i.y / 32]) };
    });
    if (process.env.LOG && w < 1000) console.log(JSON.stringify(got));
    await page.waitForTimeout(1500);
    // Walk there with a tap on the floor in front of the bar, then look a little closer.
    const at = await page.evaluate(([x, y]) => { const { rig, view } = window.__ph3d; const v = view.model(window.__ph3d.api.state.items.find((i) => i.typeId === 'bar').uid).position.clone(); return rig.toScreen(v.set(x, 0, y)); }, [got.x0 + 4, got.row + 1.35]);
    if (w < 1000) await page.touchscreen.tap(at.x, at.y); else { await page.mouse.click(at.x, at.y); await page.mouse.move(640, 380); for (let i = 0; i < Number(process.env.ZOOM ?? 0); i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(80); } }
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${out}/${name}-${tag}.png` });
    if (process.env.TURN && w > 1000) for (const y of [90, 180, 270]) {
      await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${name}-${tag}-${y}.png` });
    }
  } catch (e) { console.log('ERR', String(e).slice(0, 500)); await page.screenshot({ path: `${out}/${name}-${tag}-err.png` }).catch(() => {}); }
  await page.close();
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
