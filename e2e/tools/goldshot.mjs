// GOLD AS FURNITURE look: the Debug row opens the Gold exchange panel, then coins / bag / ingot go on the bar and the stack + chest on the
// floor. Usage: node e2e/tools/goldshot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5237';
const out = process.argv[3] ?? '.';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780]]) {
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
  // The Debug row: turns the exchange on, grants test gold, opens the panel.
  await click('button:has-text("Gold exchange: +")');
  await page.waitForTimeout(1200);
  console.log(name, 'panel visible', await page.locator('.gold-exchange-panel').isVisible());
  await page.screenshot({ path: `${out}/gold-${name}-1-panel.png` });
  // Pick the coin bag tile and step to 3.
  await click('.gx-tile:nth-child(4)');
  await click('.gx-step:has-text("+")');
  await click('.gx-step:has-text("+")');
  await page.screenshot({ path: `${out}/gold-${name}-2-bag3.png` });
  await click('.gx-mint');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/gold-${name}-3-confirm.png` });
  await click('.confirm-panel button:has-text("Exchange")');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/gold-${name}-4-after.png` });
  console.log(name, 'purse', await page.locator('.gx-purse').textContent());
  // Mint the rest through the API and place them.
  const placed = await page.evaluate(async () => {
    const p = window.__ph3d;
    await p.api.debugGoldFurni(2000);
    for (const id of ['coin_bronze', 'coin_silver', 'coin_gold', 'gold_ingot', 'gold_stack', 'vault_chest']) await p.api.mintGold(id, 1);
    const room = p.view.room;
    let items = await p.api.getItems();
    const bars = items.filter((i) => i.roomId === room.id && i.typeId === 'bar').sort((a, b) => a.x - b.x);
    const tables = items.filter((i) => i.roomId === room.id && i.typeId === 'table');
    const log = [];
    const put = async (typeId, spots) => {
      const it = (await p.api.getItems()).find((i) => i.typeId === typeId && i.roomId === null);
      if (!it) return log.push(`${typeId}: none in bag`);
      for (const c of spots) {
        const r = await p.api.placeItem(it.uid, { center: c, facing: 'down', snap: true });
        if (r && r.some((i) => i.uid === it.uid && i.roomId !== null)) {
          items = r;
          return log.push(`${typeId} at ${c.x},${c.y}`);
        }
      }
      log.push(`${typeId}: no spot`);
    };
    const onBar = (k) => (bars[k] ? [{ x: bars[k].x, y: bars[k].y - 16 }, { x: bars[k].x - 6, y: bars[k].y - 14 }] : []);
    await put('coin_bronze', onBar(1));
    await put('coin_silver', onBar(2));
    await put('coin_gold', onBar(3));
    await put('coin_bag', onBar(4));
    await put('gold_ingot', tables[0] ? [{ x: tables[0].x, y: tables[0].y - 16 }, { x: tables[0].x - 8, y: tables[0].y - 12 }] : onBar(5));
    const t0 = tables[0] ?? { x: 160, y: 300 };
    const floor = [{ x: t0.x + 96, y: t0.y + 32 }, { x: t0.x + 96, y: t0.y + 64 }, { x: t0.x + 128, y: t0.y + 64 }, { x: t0.x - 32, y: t0.y + 96 }, { x: t0.x + 32, y: t0.y + 96 }];
    for (let y = room.h * 32 - 80; y > 96; y -= 32) for (let x = 80; x < room.w * 32 - 48; x += 32) floor.push({ x, y });
    await put('gold_stack', [{ x: t0.x + 192, y: t0.y + 64 }, ...floor]);
    await put('vault_chest', floor.slice(2));
    p.view.setItems(await p.api.getItems());
    return log.join(' | ');
  });
  console.log(name, placed);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/gold-${name}-5-room.png` });
  await page.mouse.move(250, 215);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(120); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/gold-${name}-6-zoom.png` });
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
