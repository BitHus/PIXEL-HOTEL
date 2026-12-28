// THE RACK SETS in the game: 24 orders made through the real API, set out in the tavern by the real placing rules, the Workshop and the Book.
// node e2e/tools/rack-sets-look-28dec.mjs <port> <outdir>
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const RECIPES = JSON.parse(readFileSync(new URL('../../shared/data/recipesRackSets.json', import.meta.url), 'utf8'));
const IDS = RECIPES.map((r) => r.id);
const NEED = {};
for (const r of RECIPES) for (const [id, n] of Object.entries(r.inputs)) NEED[id] = (NEED[id] ?? 0) + n;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 3 });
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
  const url = `http://127.0.0.1:${port}/three.html?e2e&stage=0&notitle&hour=14`;
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const ready = async () => { await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 }); await page.waitForTimeout(3500); };
  const goTo = async (x, y) => { await page.evaluate(([a, b]) => window.__ph3d.api.walk({ x: a, y: b }).then((p) => p && window.__ph3d.me.follow(p, null, false)), [x, y]); await page.waitForTimeout(600); await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 15000 }).catch(() => console.log('still walking')); };
  const turn = (k) => page.evaluate((n) => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + (Math.PI / 2) * n); }, k);
  await page.goto(url, { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await ready();
  console.log('files before anyone owns a piece', JSON.stringify([...files]));
  console.log('crafts', JSON.stringify(await page.evaluate(async ([ids, need]) => {
    const { api } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, level: 20, materials: { ...s.player.materials, ...need } } });
    const early = [];
    for (const id of ['lodge_skull', 'armoury_gargoyle', 'alchemy_egg']) early.push((await api.craft(id)) === null);
    const refused = [];
    for (const id of ids) if (!(await api.craft(id))) refused.push(id);
    return { shutAtFirst: early, refused, left: Object.keys(need).filter((m) => api.state.player.materials[m]) };
  }, [IDS, NEED])));
  const spot = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const own = (id) => api.state.items.find((i) => i.typeId === id && i.roomId === null);
    const table = api.state.items.find((i) => i.typeId === 'table');
    const roomId = table.roomId;
    const room = window.__ph3d.view.room;
    // The hall is cleared in this test save; two more tables carry the small things.
    let s = api.state;
    const top = Math.max(...s.items.map((i) => i.uid));
    s = { ...s, items: [...s.items.map((i) => (i.roomId === roomId && ['chair', 'rug', 'bench', 'brewing_barrel', 'table'].includes(i.typeId) ? { ...i, roomId: null } : i)), { ...table, uid: top + 1, roomId: null }] };
    api.commit(s);
    const put = async (id, x, y, extra = {}, reach = 6) => {
      for (let r = 0; r <= reach; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || (extra.side && dy)) continue;
        if (await api.placeItem(own(id).uid, { center: { x: x + dx * 8, y: y + dy * 8 }, facing: 'up', snap: true, ...extra })) return [id, x + dx * 8, y + dy * 8];
      }
      return [id, 'REFUSED'];
    };
    const log = [[room.w, room.h]];
    const wall = (mid) => ({ side: 'front', mid, facing: 'down' });
    for (const [id, x] of [['lodge_bear', 48], ['lodge_skull', 88], ['lodge_boar', 128], ['armoury_sword', 160], ['armoury_shield', 192], ['armoury_axe', 224], ['armoury_crossbow', 288]]) log.push(await put(id, x, room.h, wall(30), 12));
    for (const [id, x] of [['armoury_mace', 408], ['lodge_pike', 480]]) log.push(await put(id, x, room.h, wall(30), 16)); // the left wall is the hearth's: it steps aside for wall pieces
    for (const [id, x] of [['lodge_pack', 40], ['lodge_quiver', 72], ['lodge_trap', 104], ['armoury_gargoyle', 144], ['alchemy_raven', 184], ['alchemy_cauldron', 224], ['alchemy_egg', 264]]) log.push(await put(id, x, room.h - 24, {}, 4));
    const small = [['lodge_mug', 'armoury_helm', 'armoury_horn'], ['alchemy_flask', 'alchemy_book', 'alchemy_candle', 'alchemy_crystal', 'alchemy_mortar']];
    for (const [n, x] of [[0, 96], [1, 208]]) {
      const t = await put('table', x, room.h - 88, { facing: 'down' });
      log.push(t);
      const at = api.state.items.filter((i) => i.typeId === 'table' && i.roomId === roomId).at(-1);
      let k = 0;
      for (const id of small[n]) log.push(await put(id, at.x - 24 + (48 / (small[n].length - 1)) * k, at.y - 16 + (n && k++ % 2 ? 9 : n ? -7 : (k++, 0)), { facing: 'down' }, 2));
    }
    api.flushSave();
    return log;
  });
  console.log('spot', JSON.stringify(spot));
  await page.goto(url);
  await ready();
  console.log('kept after loading', await page.evaluate((ids) => window.__ph3d.api.state.items.filter((i) => ids.includes(i.typeId) && i.roomId !== null).length, IDS), 'files', JSON.stringify([...files]));
  await goTo(152, spot[0][1] - 128);
  for (const i of [0, 1, 2, 3]) { await shot(`room-${i * 90}`); await turn(1); await page.waitForTimeout(1500); }
  await turn(1);
  await page.evaluate(() => window.__ph3d.rig.zoomEased(1.6));
  await page.waitForTimeout(2000);
  await shot('room-near');
  console.log('draws', JSON.stringify(await page.evaluate(() => { const r = window.__ph3d.stage?.renderer?.info?.render; return r ? [r.calls, r.triangles] : null; })));
  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForTimeout(1500);
  await shot('phone-near');
  // The Workshop and the Book, with half of one set found.
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Workshop/.test(x.getAttribute('aria-label') ?? x.title ?? '') || x.textContent.trim() === 'Workshop'); b?.click(); });
  await page.waitForTimeout(900);
  await page.evaluate(() => [...document.querySelectorAll('.workshop-panel button')].find((x) => /carpentry/i.test(x.textContent + (x.getAttribute('aria-label') ?? '')))?.click());
  await page.waitForTimeout(700);
  await shot('workshop-shut');
  await page.locator('.workshop-orders-head').nth(1).click({ timeout: 5000 }).catch((e) => console.log('orders head', String(e).slice(0, 120)));
  await page.waitForTimeout(500);
  await shot('workshop-open');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^menu/i.test(x.getAttribute('aria-label') ?? x.title ?? ''))?.click());
  await page.waitForTimeout(700);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^(the )?book/i.test((x.getAttribute('aria-label') ?? '') || x.textContent.trim()))?.click());
  await page.waitForTimeout(900);
  await page.evaluate(() => [...document.querySelectorAll('.book-panel button, button')].find((x) => /^\W*furniture/i.test(x.textContent.trim()) || /^furniture/i.test(x.getAttribute('aria-label') ?? ''))?.click());
  await page.waitForTimeout(1500);
  await page.locator('.book-group').nth(1).scrollIntoViewIfNeeded().catch(() => {});
  await shot('book');
  console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
}
