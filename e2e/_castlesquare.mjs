// CS1 THE CASTLE SQUARE (coder, 3 Dec): headless at 412x915, 360x780 and 1280x800 with ?square=1. Travel -> Castle Square pin, read the draw
// calls and triangles (?stats), TAP the Seed Barrow (a real tap on its counter), buy a seed (Buy 1), tap Plank & Peg, buy a chair, check the
// bag and the wallet, then Travel -> Your tavern. Prints console errors; shots go to <outdir> (look at them, do not commit them).
// Usage: PW_CHROME=<chrome> node e2e/_castlesquare.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5287';
const out = process.argv[3] ?? 'test-results/square';
const url = `http://localhost:${port}/three.html?notitle&e2e&stats&square=1`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
for (const [name, w, h, touch] of [['412x915', 412, 915, true], ['360x780', 360, 780, true], ['1280x800', 1280, 800, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3000);
  // Close anything the start put up (guide cards, notes).
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  const openTravel = () => page.evaluate(() => window.__ph3d.places && document.querySelector('.hud3d-col button[title^="Worlds"], button[title^="Worlds"], button[title^="Travel"]')?.click());
  await openTravel();
  await page.waitForTimeout(700);
  check(`${name} square pin`, (await page.locator('.tm-pin.pin-square').count()) === 1);
  await S('00-travel');
  await click('.tm-pin.pin-square');
  await page.waitForTimeout(3000);
  check(`${name} in the square`, await page.evaluate(() => window.__ph3d.places.square()?.inSquare === true));
  await S('01-square');
  // Day light and a wider look for the owner's sheet (zoom back after).
  await page.evaluate(() => {
    window.__ph3d.stage.setNight(false);
    window.__ph3d.rig.zoomBy(0.55);
  });
  await page.waitForTimeout(1500);
  await S('01b-square-day-wide');
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1 / 0.55));
  await page.waitForTimeout(500);
  const stats = await page.evaluate(() => {
    const i = window.__ph3d.stage.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles };
  });
  console.log(name, 'square stats', JSON.stringify(stats));
  check(`${name} draw calls under 120`, stats.calls > 0 && stats.calls <= 120, String(stats.calls));
  check(`${name} triangles under 90k`, stats.triangles <= 90000, String(stats.triangles));
  check(`${name} hotbar hidden`, await page.evaluate(() => { const b = document.querySelector('.hotbar'); return !b || b.offsetParent === null || getComputedStyle(b).visibility === 'hidden' || b.classList.contains('hidden') || b.hidden; }));

  /** A real tap on a world point (the stall's counter). */
  const tapWorld = async (x, y, z) => {
    // The camera is locked on the avatar: zoom out until the stall is on screen (inside the free area), then tap it.
    let p = null;
    for (let i = 0; i < 6; i++) {
      p = await page.evaluate(([x, y, z]) => window.__ph3d.rig.toScreen({ x, y, z }), [x, y, z]);
      if (p.x > 20 && p.x < w - 80 && p.y > 140 && p.y < h - 200) break;
      await page.evaluate(() => window.__ph3d.rig.zoomBy(0.8));
      await page.waitForTimeout(400);
    }
    console.log(name, 'tap', x, z, '->', Math.round(p.x), Math.round(p.y));
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.waitForTimeout(60);
    await page.mouse.up();
    return p;
  };
  /** Waits (up to 15 s: swiftshader frames are slow) for the stall panel after the walk. */
  const waitPanel = async () => {
    for (let i = 0; i < 30; i++) {
      if (await page.locator('.stall-panel:not([hidden])').count()) return 1;
      await page.waitForTimeout(500);
    }
    return 0;
  };
  const gems0 = await page.evaluate(async () => (await window.__ph3d.api.getPlayer()).wallet.gems);
  // The Seed Barrow: top-left cell (1, 1), the counter is the front row.
  // One re-tap like a player would: a 2 s swiftshader frame between down and up can turn a 60 ms tap into a long press.
  const tapStall = async (x, z) => {
    for (let i = 0; i < 2; i++) {
      await tapWorld(x, 0.9, z);
      if (await waitPanel()) return 1;
      console.log(name, 'tap missed, tapping again');
    }
    return 0;
  };
  const seedPanel = await tapStall(2.5, 2.5);
  check(`${name} seed barrow panel opens on a tap`, seedPanel === 1);
  if (!seedPanel) {
    await page.evaluate(() => window.__ph3d.places.square()?.talk('seed_barrow'));
    await page.waitForTimeout(4500);
  }
  await S('02-seed-stall');
  const small = await page.evaluate(() => [...document.querySelectorAll('.stall-panel button, .stall-panel input')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.className));
  check(`${name} stall targets 44 px`, small.length === 0, JSON.stringify(small));
  const seeds0 = await page.evaluate(async () => (await window.__ph3d.api.getPlayer()).materials.turnip_seed ?? 0);
  await click('.stall-panel .stall-all .shop-card');
  await S('03-seed-confirm');
  await click('.confirm-yes');
  await page.waitForTimeout(600);
  const seeds1 = await page.evaluate(async () => (await window.__ph3d.api.getPlayer()).materials.turnip_seed ?? 0);
  check(`${name} bought a seed`, seeds1 === seeds0 + 1, `${seeds0} -> ${seeds1}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Plank & Peg: top-left cell (5, 1).
  const pegPanel = await tapStall(6.5, 2.5);
  check(`${name} carpenter panel opens on a tap`, pegPanel === 1);
  if (!pegPanel) {
    await page.evaluate(() => window.__ph3d.places.square()?.talk('plank_peg'));
    await page.waitForTimeout(4500);
  }
  await S('04-carpenter');
  const chairs0 = await page.evaluate(async () => (await window.__ph3d.api.getInventory()).furniture.filter((f) => f.typeId === 'chair' && f.roomId === null).length);
  const chairCard = page.locator('.stall-panel .stall-all .shop-card', { hasText: /chair/i }).first();
  await chairCard.dispatchEvent('click');
  await page.waitForTimeout(700);
  await click('.confirm-yes');
  await page.waitForTimeout(800);
  const chairs1 = await page.evaluate(async () => (await window.__ph3d.api.getInventory()).furniture.filter((f) => f.typeId === 'chair' && f.roomId === null).length);
  check(`${name} bought a chair`, chairs1 === chairs0 + 1, `${chairs0} -> ${chairs1}`);
  check(`${name} still in the square (no placing)`, await page.evaluate(() => window.__ph3d.places.square()?.inSquare === true && !window.__ph3d.build.busy));
  const gems1 = await page.evaluate(async () => (await window.__ph3d.api.getPlayer()).wallet.gems);
  console.log(name, 'gems', gems0, '->', gems1);
  await S('05-after-buys');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Back to the tavern by the Travel map.
  await openTravel();
  await page.waitForTimeout(700);
  await click('.tm-pin.pin-tavern');
  await page.waitForTimeout(3000);
  check(`${name} back in the tavern`, await page.evaluate(() => window.__ph3d.view.room.kind === 'shop' && window.__ph3d.places.square()?.inSquare === false));
  check(`${name} hotbar back`, await page.evaluate(() => { const b = document.querySelector('.hotbar'); return !!b && b.offsetParent !== null; }));
  await S('06-tavern');
  check(`${name} no console errors`, errors.length === 0, errors.join(' | ').slice(0, 400));
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL OK');
process.exit(failed ? 1 : 0);
