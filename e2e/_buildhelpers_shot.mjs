// H3 build helpers look. Usage: PW_CHROMIUM=... node e2e/_buildhelpers_shot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5206';
const out = process.argv[3] ?? '.';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  const bought = await page.evaluate(async () => {
    const p = window.__ph3d;
    const r = [];
    for (const t of ['crate', 'banner']) r.push(!!(await p.api.buyCatalog(t)));
    p.build.setItems(await p.api.getItems());
    await p.inventory.refresh();
    return r;
  });
  console.log(name, 'bought', bought);
  await page.keyboard.press('b');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/bh-${name}-0-build.png` });
  await page.locator('.pieces-btn').dispatchEvent('click');
  await page.waitForTimeout(500);
  console.log(name, 'rows', await page.evaluate(() => [...document.querySelectorAll('.pieces-row')].map((r) => r.textContent)));
  await page.screenshot({ path: `${out}/bh-${name}-1-list.png` });
  const before = await page.evaluate(() => window.__ph3d.rig.toScreen(window.__ph3d.view.topOf(window.__ph3d.view.items[0].uid)));
  const rows = page.locator('.pieces-row');
  const n = await rows.count();
  await rows.nth(Math.min(2, n - 1)).dispatchEvent('click');
  await page.waitForTimeout(1500);
  console.log(name, 'menu', await page.evaluate(() => document.querySelector('.item-menu')?.textContent ?? null), 'list open', await page.evaluate(() => !document.querySelector('.pieces-list').hidden));
  console.log(name, 'menu buttons', await page.evaluate(() => [...document.querySelectorAll('.item-buttons button')].map((b) => b.textContent + (b.hidden ? '(hidden)' : '') + (b.classList.contains('dim') ? '(dim)' : ''))));
  await page.screenshot({ path: `${out}/bh-${name}-2-selected.png` });
  // Wall item: hang the torch off-centre, select it, Centre.
  const wall = await page.evaluate(async () => {
    const p = window.__ph3d;
    const items = await p.api.getItems();
    const t = items.find((i) => i.roomId === null && i.typeId === 'banner');
    if (!t) return 'no torch in bag';
    const room = p.view.room;
    p.build.startPlacing('banner');
    const c = p.build.placer.center;
    let ok = false;
    for (const dx of [-96, -64, -32, 32, 64, 96]) {
      p.build.placer.moveTo({ x: c.x + dx, y: c.y });
      if (p.build.placer.valid) { ok = await p.build.placer.place(); if (ok) break; }
    }
    if (!ok) { p.build.placer.cancel(); return 'place refused'; }
    const r = await p.api.getItems();
    const it = r.find((i) => i.uid === t.uid);
    return { uid: t.uid, x: it.x, y: it.y, roomW: room.w };
  });
  console.log(name, 'wall', JSON.stringify(wall));
  if (typeof wall === 'object') {
    await page.evaluate((uid) => {
      const p = window.__ph3d;
      p.build.menu.open(uid, { name: 'Torch' }, true);
    }, wall.uid);
    const sel = await page.evaluate(async (uid) => {
      const p = window.__ph3d;
      const it = p.view.item(uid);
      const rows = [...document.querySelectorAll('.pieces-row')];
      return rows.length;
    }, wall.uid);
    // Use the Pieces list to select the torch properly.
    await page.locator('.pieces-btn').dispatchEvent('click');
    await page.waitForTimeout(300);
    const row = page.locator('.pieces-row', { hasText: /banner/i }).first();
    await row.dispatchEvent('click');
    await page.waitForTimeout(1200);
    console.log(name, 'torch menu', await page.evaluate(() => [...document.querySelectorAll('.item-buttons button')].map((b) => b.textContent + (b.hidden ? '(hidden)' : '') + (b.classList.contains('dim') ? '(dim)' : ''))));
    await page.screenshot({ path: `${out}/bh-${name}-3-torch.png` });
    await page.locator('.item-buttons button[aria-label^="Align"]').dispatchEvent('click');
    await page.waitForTimeout(800);
    console.log(name, 'after centre', await page.evaluate((uid) => { const i = window.__ph3d.view.item(uid); return [i.x, i.y, window.__ph3d.view.room.w]; }, wall.uid));
    await page.screenshot({ path: `${out}/bh-${name}-4-centred.png` });
    await page.evaluate(() => window.__ph3d.build.menu.close());
  }
  // Duplicate (crates are in the bag): the menu of a placed crate is not there; use the table: dim. Place a ghost aligned with the table column.
  const g = await page.evaluate(async () => {
    const p = window.__ph3d;
    p.build.startPlacing('crate');
    const table = p.view.items.find((i) => i.typeId === 'table');
    const c = p.build.placer.center;
    p.build.placer.moveTo({ x: table.x, y: table.y + 160 });
    return { table: [table.x, table.y] };
  });
  await page.waitForTimeout(600);
  console.log(name, 'ghost', JSON.stringify(g), await page.evaluate(() => [...window.__ph3d.build.placer.object ? [1] : []].length));
  await page.screenshot({ path: `${out}/bh-${name}-5-ghost.png` });
  console.log(name, 'errors', errors.slice(0, 5));
  await ctx.close();
}
await browser.close();
