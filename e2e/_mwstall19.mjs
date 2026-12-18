// BIG-ALL-6 EVENT STALL look check: ?season=midwinter, the Midwinter stall on the square (east of the fountain), its town map pin,
// a tap on the pin walks there and opens the Midwinter card; a tap on the booth itself does the same.
// Usage: node e2e/_mwstall19.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5291';
const out = process.argv[3] ?? 'test-results/mwstall';
const url = `http://localhost:${port}/three.html?notitle&e2e&season=midwinter&stage=0`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['p412', 412, 915], ['p360', 360, 780]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  // 1) The town map: the event pin and its word.
  await page.evaluate(() => window.__ph3d.places.square().openTownMap());
  await page.waitForTimeout(1500);
  const pin = await page.evaluate(() => {
    const b = document.querySelector('.tw-pin.kind-event');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const word = [...document.querySelectorAll('.tw-label')].find((l) => l.textContent === 'Midwinter stall');
    return { aria: b.getAttribute('aria-label'), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), word: word ? word.getBoundingClientRect().toJSON() : null, vis: word ? getComputedStyle(word).visibility : null };
  });
  console.log(name, 'pin', JSON.stringify(pin));
  await page.screenshot({ path: `${out}/${name}-map.png` });
  // FIXLIST L3: the Grand Hotel word vs its pin, the Plank & Peg pin at the left edge.
  const l3 = await page.evaluate(() => {
    const box = (e) => (e ? e.getBoundingClientRect().toJSON() : null);
    const sc = document.querySelector('.town-map .tw-scroll, .town-map [class*="scroll"]');
    return { hotelPin: box(document.querySelector('.tw-pin.pin-hotel')), hotelWord: box([...document.querySelectorAll('.tw-label')].find((l) => l.textContent === 'Grand Hotel')), plankPin: box(document.querySelector('.tw-pin.pin-plank_peg')), board: box(sc) };
  });
  console.log(name, 'L3', JSON.stringify(l3));
  // 2) Tap the pin: walk to the booth, then the card.
  if (pin) {
    await page.evaluate(() => document.querySelector('.tw-pin.kind-event')?.click());
    await page.waitForFunction(() => !!document.querySelector('.midwinter-panel') && getComputedStyle(document.querySelector('.midwinter-panel')).display !== 'none' && document.querySelector('.midwinter-panel').offsetParent !== null, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
    const card = await page.evaluate(() => ({ open: !!document.querySelector('.midwinter-panel')?.offsetParent, top: document.querySelector('.mw-top')?.textContent ?? null, me: window.__ph3d.me.pos }));
    console.log(name, 'card after pin', JSON.stringify(card));
    await page.screenshot({ path: `${out}/${name}-card.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }
  await page.screenshot({ path: `${out}/${name}-booth.png` });
  // 3) Tap the booth in 3D (its canopy middle).
  await page.evaluate(() => window.__ph3d.panels?.close?.());
  const at = await page.evaluate(() => {
    const h = window.__ph3d;
    const V = h.stage.scene.position.constructor;
    const s = h.rig.toScreen(new V(35 + 1.5, 1.2, 8 + 1));
    return [Math.round(s.x), Math.round(s.y)];
  });
  await page.touchscreen.tap(at[0], at[1]);
  await page.waitForTimeout(4000);
  const card2 = await page.evaluate(() => !!document.querySelector('.midwinter-panel')?.offsetParent);
  console.log(name, 'booth tap at', at, 'card', card2);
  await page.screenshot({ path: `${out}/${name}-boothtap.png` });
  console.log(name, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
