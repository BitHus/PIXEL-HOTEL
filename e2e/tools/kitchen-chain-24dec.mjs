// THE KITCHEN CHAIN in the real tavern: every step is a real tap (mill, prep table, oven in the wall, stove), at phone size, then the models from four sides.
// node e2e/tools/kitchen-chain-24dec.mjs <port> <outdir> [width] [height]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5953', out = 'tools/out/chain', W = '360', H = '780'] = process.argv.slice(2);
const [width, height] = [Number(W), Number(H)];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: width < 700 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const OVEN = -1;
/** Turns the view to a station and taps it where it is drawn. */
const tapAt = async (uid) => {
  const p = await page.evaluate(async ([uid, cx, cy]) => {
    const { rig, view, tavern } = window.__ph3d;
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
    let v;
    if (uid === -1) { v = tavern.ovenAt().top.clone(); v.y = 0.7; } else { const m = view.model(uid); v = m.position.clone(); m.getWorldPosition(v); v.y += 0.6; }
    const at = async (x, z) => { rig.setFocus(1.5, x, z); await frames(3); return { ...rig.toScreen(v) }; };
    let [x, z] = [0, 0];
    for (let k = 0; k < 4; k++) {
      const [o, a, b] = [await at(x, z), await at(x + 0.5, z), await at(x, z + 0.5)];
      const [ax, ay, bx, by] = [(a.x - o.x) * 2, (a.y - o.y) * 2, (b.x - o.x) * 2, (b.y - o.y) * 2];
      const d = ax * by - bx * ay;
      const [ex, ey] = [cx - o.x, cy - o.y];
      x += (ex * by - bx * ey) / d;
      z += (ax * ey - ex * ay) / d;
    }
    return at(x, z);
  }, [uid, width / 2, height * 0.5]);
  console.log('tap', uid, Math.round(p.x), Math.round(p.y));
  await shot(`aim-${uid}`);
  await page.touchscreen.tap(p.x, p.y);
  return p;
};
const panel = () => page.evaluate(() => window.__ph3d.panels.open);
const bag = () => page.evaluate(() => { const m = window.__ph3d.api.state.player.materials; return Object.fromEntries(['wheat', 'beet', 'flour', 'sugar', 'dough', 'raw_kroket', 'bread', 'sukerbole', 'kroket'].map((k) => [k, m[k] ?? 0])); });
const finish = () => page.evaluate(async () => {
  const { api, tavern } = window.__ph3d;
  const s = api.state;
  api.commit({ ...s, tavern: { ...s.tavern, works: s.tavern.works.map((w) => ({ ...w, readyAt: Date.now() - 1 })), cooks: s.tavern.cooks.map((c) => ({ ...c, readyAt: Date.now() - 1 })) } });
  await tavern.store.refresh();
});
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const uids = await page.evaluate(async () => {
    const { api, view, tavern } = window.__ph3d;
    let s = api.state;
    const next = s.nextUid;
    const mk = (typeId, i) => ({ ...s.items.find((x) => x.typeId === 'stove'), uid: next + i, typeId, roomId: null, facing: 'down' });
    api.commit({ ...s, nextUid: next + 2, items: [...s.items, mk('grain_mill', 0), mk('prep_table', 1)], player: { ...s.player, materials: { ...s.player.materials, wheat: 12, beet: 4, potato: 6 } }, tavern: { ...s.tavern, guests: [] } });
    s = api.state;
    const stove = s.items.find((x) => x.typeId === 'stove');
    const spots = [];
    for (let x = 16; x < 900; x += 16) for (let y = 16; y < 900; y += 16) spots.push([Math.hypot(x - stove.x, y - stove.y), x, y]);
    spots.sort((a, b) => a[0] - b[0]);
    for (const uid of [next, next + 1]) for (const [, x, y] of spots) if (x > stove.x && api.state.items.every((i) => i.roomId !== stove.roomId || i.typeId.includes('rug') || Math.hypot(i.x - x, i.y - y) > 62) && (await api.placeItem(uid, { center: { x, y }, facing: 'down', snap: 'grid' }))) break;
    view.setItems?.(api.state.items);
    await tavern.store.refresh();
    return { mill: next, prep: next + 1, stove: stove.uid, placed: api.state.items.filter((i) => i.roomId === stove.roomId).map((i) => [i.typeId, i.roomId, i.x, i.y]) };
  });
  console.log(JSON.stringify(uids));
  await page.waitForTimeout(2500);
  await shot('00-kitchen');
  /** Tap, wait for the panel, start with the card's own button, collect with a second tap. */
  const step = async (n, uid, recipe) => {
    await tapAt(uid);
    await page.waitForFunction(() => window.__ph3d.panels.open !== null, null, { timeout: 25000 }).catch(() => console.log('NO PANEL', n));
    await page.waitForTimeout(500);
    await shot(`${n}-a-panel`);
    const card = page.locator(`[data-work="${recipe}"] button, [data-food="${recipe}"] button`).first();
    await card.click({ timeout: 8000 });
    await page.waitForTimeout(700);
    await shot(`${n}-b-work`);
    await page.evaluate(() => window.__ph3d.panels.close());
    await page.waitForTimeout(1200);
    await shot(`${n}-c-room`);
    await finish();
    await page.waitForTimeout(1200);
    await shot(`${n}-d-ready`);
    await tapAt(uid);
    await page.waitForTimeout(1800);
    await shot(`${n}-e-got`);
    console.log(n, await panel(), JSON.stringify(await bag()));
  };
  await step('1-mill', uids.mill, 'flour_wheat');
  await step('2-prep', uids.prep, 'dough');
  await step('3-oven', OVEN, 'bread');
  await page.evaluate(() => { const { api } = window.__ph3d; const s = api.state; api.commit({ ...s, player: { ...s.player, materials: { ...s.player.materials, raw_kroket: 2, dough: 1, sugar: 2 } } }); });
  await step('4-oven', OVEN, 'sukerbole');
  await step('5-stove', uids.stove, 'kroket');
  console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
} catch (e) { console.log('FAILED', String(e).slice(0, 400)); await shot('fail'); console.log(errors.slice(0, 4).join(' | ')); } finally { await browser.close(); }
