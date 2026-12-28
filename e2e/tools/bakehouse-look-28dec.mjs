// THE OLD BAKEHOUSE in the game: the orders in the Workshop, all eight made through the real API, placed in the tavern, the Book.
// node e2e/tools/crumbs-look-28dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const IDS = ['bakehouse_sack', 'bakehouse_peels', 'bakehouse_board', 'bakehouse_loaf', 'bakehouse_chest', 'bakehouse_crock', 'bakehouse_trough', 'bakehouse_oven'];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${port}`)) ws.connectToServer(); });
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const url = `http://localhost:${port}/three.html?e2e&stage=0&notitle&hour=14`;
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const ready = async () => { await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 }); await page.waitForTimeout(3500); };
  const goTo = async (x, y) => { await page.evaluate(([a, b]) => window.__ph3d.api.walk({ x: a, y: b }).then((p) => p && window.__ph3d.me.follow(p, null, false)), [x, y]); await page.waitForTimeout(600); await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 15000 }).catch(() => console.log('still walking')); };
  const turn = (k) => page.evaluate((n) => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + (Math.PI / 2) * n); }, k);
  await page.goto(url, { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await ready();
  console.log('crafts', JSON.stringify(await page.evaluate(async (ids) => {
    const { api } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, level: 20, materials: { ...s.player.materials, flour: 99, bread: 99, sukerbole: 60, planks: 40, glass: 20 } } });
    const early = await api.craft('bakehouse_oven');
    const made = [];
    for (const id of ids) made.push([id, !!(await api.craft(id))]);
    made.push(['flour_white_dye', !!(await api.craft('flour_white_dye'))], ['bakery_check', !!(await api.craft('bakery_check'))]);
    return { early: early === null, made };
  }, IDS)));
  // Set out along the side wall of the hall by the real placing rules (that corner of this test save is cleared first).
  const spot = await page.evaluate(async (ids) => {
    const { api } = window.__ph3d;
    const s = api.state;
    const own = (id) => api.state.items.find((i) => i.typeId === id);
    const roomId = own('table').roomId;
    api.commit({ ...s, items: s.items.map((i) => (i.roomId === roomId && ['chair', 'rug', 'bench', 'brewing_barrel', 'table'].includes(i.typeId) ? { ...i, roomId: null } : i)) });
    const put = async (id, x, y, extra = {}) => {
      for (let r = 0; r <= 5; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (await api.placeItem(own(id).uid, { center: { x: x + dx * 16, y: y + dy * 16 }, facing: 'up', snap: true, ...extra })) return [id, x + dx * 16, y + dy * 16];
      }
      return [id, 'REFUSED'];
    };
    const log = [];
    for (const [id, x, y, extra] of [['bakehouse_oven', 128, 448], ['bakehouse_trough', 192, 480], ['bakehouse_peels', 64, 512, { side: 'front', mid: 26, facing: 'down' }], ['bakehouse_chest', 64, 480], ['bakehouse_sack', 240, 480], ['table', 160, 384, { facing: 'down' }]]) log.push(await put(id, x, y, extra));
    const t = own('table');
    for (const [id, dx] of [['bakehouse_loaf', -22], ['bakehouse_board', 2], ['bakehouse_crock', 24]]) log.push([id, !!(await api.placeItem(own(id).uid, { center: { x: t.x + dx, y: t.y - 16 }, facing: 'down', snap: true }))]);
    api.flushSave();
    return log;
  }, IDS);
  console.log('spot', JSON.stringify(spot));
  await page.goto(url);
  await ready();
  console.log('kept after loading', JSON.stringify(await page.evaluate((ids) => window.__ph3d.api.state.items.filter((i) => ids.includes(i.typeId)).map((i) => [i.typeId, i.roomId !== null && i.roomId !== undefined, i.x, i.y]), IDS)));
  await goTo(208, 416);
  await turn(1);
  await page.waitForTimeout(1500);
  for (const i of [0, 1, 2, 3]) { await shot(`room-${i * 90}`); await turn(1); await page.waitForTimeout(1400); }
  await page.evaluate(() => window.__ph3d.rig.zoomEased(1.5));
  await page.waitForTimeout(1500);
  await shot('room-near');
  await page.waitForTimeout(700);
  await shot('room-near-2');
  // The Workshop: a poorer bag and two pieces found, so open, short and shut orders all show.
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    const seen = Object.fromEntries(Object.entries(s.player.seen).filter(([k]) => !/^bakehouse_(?!sack$|loaf$)/.test(k)));
    api.commit({ ...s, player: { ...s.player, seen, materials: { ...s.player.materials, bread: 4, flour: 5, sukerbole: 1, planks: 3, glass: 0 } } });
    api.flushSave();
  });
  await page.goto(url);
  await ready();
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Workshop/.test(x.getAttribute('aria-label') ?? x.title ?? '') || x.textContent.trim() === 'Workshop'); b?.click(); });
  await page.waitForTimeout(900);
  await page.evaluate(() => [...document.querySelectorAll('.workshop-panel button')].find((x) => /carpentry/i.test(x.textContent + (x.getAttribute('aria-label') ?? '')))?.click());
  await page.waitForTimeout(700);
  await shot('workshop-shut');
  await page.locator('.workshop-orders-head').click({ timeout: 5000 }).catch((e) => console.log('orders head', String(e).slice(0, 120)));
  await page.waitForTimeout(500);
  await shot('workshop-open');
  await page.locator('.workshop-orders .catalog-row').last().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(400);
  await shot('workshop-end');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  // The Book.
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /book/i.test(x.getAttribute('aria-label') ?? x.textContent)); b?.click(); });
  await page.waitForTimeout(900);
  if (!(await page.locator('.book-grid').isVisible().catch(() => false))) await page.keyboard.press('b');
  await page.waitForTimeout(900);
  await page.evaluate(() => [...document.querySelectorAll('.book-panel button, button')].find((x) => /^\W*furniture/i.test(x.textContent.trim()) || /^furniture/i.test(x.getAttribute('aria-label') ?? ''))?.click());
  await page.waitForTimeout(1500);
  await shot('book');
  console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
}
