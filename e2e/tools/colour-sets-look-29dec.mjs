// THE COLOUR SETS in the game: 36 orders made through the real API, set out in the tavern by the real placing rules, lit and put out, the Workshop and the Book.
// node e2e/tools/colour-sets-look-29dec.mjs <port> <outdir>
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const RECIPES = JSON.parse(readFileSync(new URL('../../shared/data/recipesColourSets.json', import.meta.url), 'utf8'));
const IDS = RECIPES.map((r) => r.id);
const NEED = {};
for (const r of RECIPES) for (const [id, n] of Object.entries(r.inputs)) NEED[id] = (NEED[id] ?? 0) + n;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  const files = new Map();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => { const m = /set-(\w+)\.glb(?!.*import)/.exec(r.url()); if (m && !r.headers()['content-type']?.includes('javascript')) files.set(m[1], (files.get(m[1]) ?? 0) + 1); });
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${port}`)) ws.connectToServer(); });
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const url = (h) => `http://localhost:${port}/three.html?e2e&stage=0&notitle&hour=${h}`;
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const ready = async () => { await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 }); await page.waitForTimeout(3500); };
  const goTo = async (x, y) => { await page.evaluate(([a, b]) => window.__ph3d.api.walk({ x: a, y: b }).then((p) => p && window.__ph3d.me.follow(p, null, false)), [x, y]); await page.waitForTimeout(600); await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 15000 }).catch(() => console.log('still walking')); await page.waitForTimeout(900); };
  const turn = (k) => page.evaluate((n) => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + (Math.PI / 2) * n); }, k);
  await page.goto(url(14), { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await ready();
  console.log('files before anyone owns a piece', JSON.stringify([...files]));
  console.log('crafts', JSON.stringify(await page.evaluate(async ([ids, need, last]) => {
    const { api } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, level: 20, materials: { ...s.player.materials, ...need } } });
    const early = [];
    for (const id of last) early.push((await api.craft(id)) === null);
    const refused = [];
    for (const id of ids) if (!(await api.craft(id))) refused.push(id);
    return { shutAtFirst: early, refused, left: Object.keys(need).filter((m) => api.state.player.materials[m]) };
  }, [IDS, NEED, RECIPES.filter((r) => r.needsSet).map((r) => r.id)])));
  const spot = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const own = (id) => api.state.items.find((i) => i.typeId === id && i.roomId === null);
    const table = api.state.items.find((i) => i.typeId === 'table');
    const roomId = table.roomId;
    const room = window.__ph3d.view.room;
    let s = api.state;
    const top = Math.max(...s.items.map((i) => i.uid));
    s = { ...s, items: [...s.items.map((i) => (i.roomId === roomId && ['chair', 'rug', 'bench', 'table'].includes(i.typeId) ? { ...i, roomId: null } : i)), ...[1, 2, 3].map((n) => ({ ...table, uid: top + n, roomId: null }))] };
    api.commit(s);
    const put = async (id, x, y, extra = {}, reach = 6) => {
      for (let r = 0; r <= reach; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || (extra.side && dy)) continue;
        if (await api.placeItem(own(id).uid, { center: { x: x + dx * 8, y: y + dy * 8 }, facing: ['smithy_coal', 'smithy_tools', 'sea_chest', 'sea_crabs'].includes(id) ? 'down' : 'up', snap: true, ...extra })) return [id, x + dx * 8, y + dy * 8];
      }
      return [id, 'REFUSED'];
    };
    const log = [[room.w, room.h]];
    const back = room.h - 24;
    log.push(await put('sea_wheel', 150, room.h, { side: 'front', mid: 30, facing: 'down' }, 14));
    for (const [id, x] of [['smithy_forge', 40], ['smithy_bellows', 88], ['smithy_grindstone', 124], ['smithy_tub', 160], ['smithy_tools', 348], ['sea_chest', 384]]) log.push(await put(id, x, back, {}, 4));
    for (const [id, x] of [['sea_ship', 40], ['smithy_coal', 76], ['ruin_column', 112], ['ruin_crystal', 150], ['ruin_knight', 188], ['ruin_urn', 224], ['lamps_post', 324], ['sea_crabs', 380]]) log.push(await put(id, x, back - 64, {}, 4));
    for (const [id, x] of [['ruin_wall', 48], ['ruin_drums', 100], ['wizard_still', 140], ['wizard_staff', 176], ['lamps_brazier', 212]]) log.push(await put(id, x, back - 112, {}, 4));
    const small = [['sea_shell', 'sea_lantern', 'lord_goblet', 'lamps_red', 'lamps_dish'], ['lord_roast', 'lord_candles', 'lord_fruit', 'lord_wine', 'lord_crown'], ['wizard_books', 'wizard_orb', 'wizard_glass', 'lamps_blue', 'lamps_candles']];
    for (const [n, x] of [[0, 56], [1, 136], [2, 216]]) {
      log.push(await put('table', x, back - 156, { facing: 'down' }));
      const at = api.state.items.filter((i) => i.typeId === 'table' && i.roomId === roomId).at(-1);
      let k = 0;
      for (const id of small[n]) log.push(await put(id, at.x - 24 + 12 * k, at.y - 16 + (k++ % 2 ? 8 : -7), { facing: 'down' }, 2));
    }
    log.push(await put('wizard_vials', 250, back - 116, { facing: 'down' }));
    api.flushSave();
    return log;
  });
  console.log('spot', JSON.stringify(spot));
  await page.goto(url(14));
  await ready();
  console.log('kept after loading', await page.evaluate((ids) => window.__ph3d.api.state.items.filter((i) => ids.includes(i.typeId) && i.roomId !== null).length, IDS), 'files', JSON.stringify([...files]));
  const H = spot[0][1];
  await goTo(150, H - 104);
  for (const i of [0, 1, 2, 3]) { await shot(`day-${i * 90}`); await turn(1); await page.waitForTimeout(1500); }
  await page.evaluate(() => window.__ph3d.rig.zoomEased(1.5));
  await page.waitForTimeout(1500);
  for (const i of [0, 2]) { if (i) { await turn(2); await page.waitForTimeout(1800); } await shot(`near-${i * 90}`); }
  await turn(2);
  await goTo(136, H - 208);
  await page.waitForTimeout(1200);
  await shot('tables');
  console.log('draws', JSON.stringify(await page.evaluate(() => { const r = window.__ph3d.stage?.renderer?.info?.render; return r ? [r.calls, r.triangles] : null; })));
  // Evening; then every lamp out and every wheel at rest, through the real use.
  await page.goto(url(21));
  await ready();
  await goTo(150, H - 104);
  await page.evaluate(() => window.__ph3d.rig.zoomEased(1.3));
  await page.waitForTimeout(1500);
  await shot('evening-lit');
  console.log('put out', JSON.stringify(await page.evaluate(async (ids) => {
    const { api } = window.__ph3d;
    const said = [];
    for (const i of api.state.items.filter((x) => ids.includes(x.typeId) && x.roomId !== null)) { const r = await api.useItem?.(i.uid); if (r) said.push(r.text); }
    return said;
  }, IDS)));
  await page.evaluate(() => window.__ph3d.api.flushSave());
  await page.goto(url(21));
  await ready();
  await page.evaluate(() => window.__ph3d.rig.zoomEased(1.3));
  await page.waitForTimeout(1500);
  await shot('evening-out');
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(url(18));
  await ready();
  await goTo(150, H - 104);
  await shot('phone');
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Workshop/.test(x.getAttribute('aria-label') ?? x.title ?? '') || x.textContent.trim() === 'Workshop'); b?.click(); });
  await page.waitForTimeout(900);
  await page.evaluate(() => [...document.querySelectorAll('.workshop-panel button')].find((x) => /carpentry/i.test(x.textContent + (x.getAttribute('aria-label') ?? '')))?.click());
  await page.waitForTimeout(700);
  await shot('workshop-shut');
  await page.locator('.workshop-orders-head').nth(8).click({ timeout: 5000 }).catch((e) => console.log('orders head', String(e).slice(0, 120)));
  await page.waitForTimeout(700);
  await shot('workshop-open');
  console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
}
