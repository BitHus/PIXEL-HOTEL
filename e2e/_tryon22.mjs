// R21-HB-A TRY IT ON: a painted hotel room and the tavern wear a style from the Catalog; Put back, Keep, room switch and reload.
// Usage: node e2e/_tryon22.mjs <port> <outdir>   (dev server: npx vite client --port <port>)
import { chromium } from 'playwright';
const [port, out] = [process.argv[2], process.argv[3]];
const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });
let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${more}`); };
for (const [size, w, h, touch] of [['360', 360, 780, true], ['1280', 1280, 800, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok('no page error', false, String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?e2e&notitle&stage=0&hour=12`);
  await page.waitForTimeout(9000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForTimeout(9000);
  await page.waitForFunction(() => window.__ph3d?.api?.state, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const shot = (n) => page.screenshot({ path: `${out}/tryon-${size}-${n}.png` });
  const bar = page.locator('.try-bar');
  const saved = (kind) => page.evaluate((k) => {
    const s = window.__ph3d.api.state;
    const r = s.rooms.find((x) => x.kind === k);
    return JSON.stringify([r.floorStyle, r.wallStyle, r.floorCells ?? null, s.player.wallet.gems, s.player.unlockedStyles]);
  }, kind);
  const disk = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([, v]) => v.includes('floorStyle')).map(([k, v]) => { try { return [k, JSON.parse(v).state?.rooms?.map((r) => [r.floorStyle, r.wallStyle, r.floorCells])]; } catch { return k; } })));
  const pick = async (id) => {
    await page.locator('#ui button[aria-label^="Catalog"]').first().dispatchEvent('click');
    await page.waitForTimeout(700);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'decor' })));
    await page.waitForTimeout(400);
    const c = page.locator(`#ui .hub-card[data-id="${id}"]`).first();
    if (!(await c.count())) { // styles may be split in floors and walls
      await page.locator('#ui .hub-tile').nth(id.startsWith('floor') ? 0 : 1).click();
      await page.waitForTimeout(400);
    }
    await page.locator(`#ui .hub-card[data-id="${id}"]`).first().click();
    await page.waitForTimeout(300);
  };
  const tryIt = async (id) => { await pick(id); await page.locator('.hub-info-second').click(); await page.waitForTimeout(2000); };

  // --- the tavern, a new save ---
  const t0 = await saved('shop'); const d0 = await disk();
  await shot('1-tavern-before');
  await pick('floor:stone_tiles');
  await shot('2-catalog');
  await page.locator('.hub-info-second').click();
  await page.waitForTimeout(2000);
  ok('bar shows', await bar.isVisible());
  await shot('3-tavern-floor-on');
  const over = await page.evaluate(() => {
    const b = document.querySelector('.try-bar').getBoundingClientRect();
    return [...document.querySelectorAll('#ui *')].filter((e) => e.childElementCount === 0 && (e.textContent.trim() !== '' || e.tagName === 'IMG') && !e.closest('.try-bar') && !e.contains(document.querySelector('.try-bar')) && e.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })).filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
    }).map((e) => e.className);
  });
  ok('nothing over the bar', over.length === 0, over.join(' | '));
  ok('nothing in the state', (await saved('shop')) === t0);
  ok('nothing on disk', (await disk()) === d0);
  await bar.getByText('Keep', { exact: true }).click();
  await page.waitForTimeout(600);
  await shot('4-keep-asks');
  await page.locator('.confirm-panel .quiet').click();
  await page.waitForTimeout(400);
  ok('cancel keeps the trial', await bar.isVisible());
  await bar.getByText('Put back').click();
  await page.waitForTimeout(1500);
  ok('put back hides the bar', !(await bar.isVisible()));
  ok('put back state', (await saved('shop')) === t0);
  await shot('5-tavern-back');

  // --- a painted hotel room ---
  await page.evaluate(async () => {
    const p = window.__ph3d;
    p.api.state.player.unlockedStyles.push('floor:red_carpet');
    p.api.state.player.wallet.gems = 500;
    const id = p.api.state.player.hotelRoomId;
    await p.api.paintFloor(id, { c: 2, r: 4 }, { c: 4, r: 6 }, 'red_carpet');
    await p.places.open(id);
  });
  await page.waitForTimeout(4000);
  const h0 = await saved('hotel');
  await shot('6-hotel-painted');
  await tryIt('floor:checker_tiles');
  await shot('7-hotel-floor-on');
  ok('painted cells untouched', (await saved('hotel')) === h0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  ok('Escape puts back', !(await bar.isVisible()) && (await saved('hotel')) === h0);
  await shot('8-hotel-back');
  await tryIt('wall:brick');
  await shot('9-hotel-wall-on');
  // another room ends it
  await page.evaluate(() => window.__ph3d.places.openKind('shop'));
  await page.waitForTimeout(3000);
  ok('room switch ends it', !(await bar.isVisible()));
  await page.evaluate(() => window.__ph3d.places.openKind('hotel'));
  await page.waitForTimeout(3000);
  await shot('10-hotel-again');
  // Keep: the normal buy
  await tryIt('wall:brick');
  await bar.getByText('Keep', { exact: true }).click();
  await page.waitForTimeout(500);
  await page.locator('.confirm-panel .confirm-yes').click();
  await page.waitForTimeout(2000);
  const after = JSON.parse(await saved('hotel')); const was = JSON.parse(h0);
  ok('Keep buys and puts on', after[1] === 'brick' && after[4].includes('wall:brick') && after[3] === was[3] - 45, `${was[3]} -> ${after[3]}`);
  ok('Keep of a wall keeps the painted cells', JSON.stringify(after[2]) === JSON.stringify(was[2]));
  ok('bar gone after Keep', !(await bar.isVisible()));
  await shot('11-hotel-kept');
  // a reload during a trial
  await tryIt('floor:checker_tiles');
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.api?.state, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  ok('reload: stored room', JSON.stringify(JSON.parse(await saved('hotel')).slice(0, 3)) === JSON.stringify(after.slice(0, 3)));
  ok('reload: no bar', !(await bar.isVisible()));
  await ctx.close();
}
await browser.close();
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
