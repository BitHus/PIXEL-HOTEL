// K1 polish look: build-mode seat line and off-screen tag edge chips. Usage: PW_CHROMIUM=... node e2e/_k1polishshot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5196';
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
  // Unload the taps through the API: the dry tap tag shows; then pan the view away so it is off screen.
  await page.evaluate(async () => {
    const p = window.__ph3d;
    for (const t of [...p.tavern.store.view.taps]) await p.api.unloadTap(t.standUid ?? t.uid ?? t.pieceUid, t.slot, t.mugs - 1);
    await p.tavern.store.refresh();
  });
  await page.waitForTimeout(2500);
  console.log(name, 'tags0', await page.evaluate(() => [...document.querySelectorAll('.service-tag')].map((e) => e.title + ':' + e.style.display)));
  await page.screenshot({ path: `${out}/k1-${name}-00-tag.png` });
  // Zoom in with the wheel on the avatar: the bar drops off the edge of the screen.
  await page.mouse.move(w / 2, h / 2);
  for (let i = 0; i < 8; i++) {
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/k1-${name}-01-edge.png` });
  // Edge chips: a dry tap is the likely tag; list what is up.
  console.log(name, 'tags', await page.evaluate(() => [...document.querySelectorAll('.service-tag')].map((e) => e.title + ':' + e.style.display)));
  console.log(name, 'edges', await page.evaluate(() => [...document.querySelectorAll('.service-edge')].map((e) => e.style.display + ' ' + (e.getAttribute('aria-label') ?? ''))));
  await page.screenshot({ path: `${out}/k1-${name}-0-play.png` });
  // Seat line: enter build mode, tap a seat.
  await page.keyboard.press('b');
  await page.waitForTimeout(800);
  const seats = await page.evaluate(() => {
    const p = window.__ph3d;
    return p.view.items
      .filter((i) => /chair|stool|bench/.test(i.typeId))
      .map((i) => {
        const t = p.view.topOf(i.uid);
        const s = t ? p.rig.toScreen(t) : null;
        return { uid: i.uid, type: i.typeId, s };
      });
  });
  console.log(name, 'seats', JSON.stringify(seats));
  const pick = seats.find((s) => s.s && s.s.x > 0 && s.s.x < w && s.s.y > 100 && s.s.y < h - 100);
  if (pick) {
    await page.mouse.move(pick.s.x, pick.s.y + 14);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(800);
    console.log(name, 'menu', await page.evaluate(() => document.querySelector('.item-menu')?.textContent ?? null));
    await page.screenshot({ path: `${out}/k1-${name}-1-seat.png` });
  }
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
