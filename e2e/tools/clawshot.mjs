// F1 Tavern claw look: a claw cabinet placed in the tavern, the close-up panel, a miss and a grab. Usage: node e2e/tools/clawshot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5200';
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
  // Buy and place a claw cabinet through the API (try spots on the main floor until one is valid).
  const placed = await page.evaluate(async () => {
    const p = window.__ph3d;
    await p.api.grantGuide(300);
    const b = await p.api.buyCatalog('claw_cabinet');
    if (!b) return 'buy refused';
    const room = p.view.room;
    for (let y = room.h * 32 - 112; y > 64; y -= 32) {
      for (let x = 144; x < room.w * 32 - 48; x += 32) {
        const r = await p.api.placeItem(b.uid, { center: { x, y }, facing: 'down', snap: true });
        if (r && r.some((i) => i.uid === b.uid && i.roomId !== null)) { p.view.setItems(r); await p.tavern.store.refresh(); return `placed at ${x},${y}`; }
      }
    }
    return 'no spot';
  });
  console.log(name, 'cabinet', placed);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/claw-${name}-0-room.png` });
  await page.evaluate(() => window.__ph3d.tavern.openClaw());
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/claw-${name}-1-panel.png` });
  // A miss in an empty corner, then a grab on the first prize's centre.
  const view = await page.evaluate(() => window.__ph3d.api.getClaw(new Date().getTimezoneOffset()));
  console.log(name, 'pile', JSON.stringify(view.prizes.map((p) => [p.id, p.rank, p.x, p.z, p.grip])), 'free', view.free, 'tokens', view.tokens);
  await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(300);
  await page.locator('.claw-drop').first().dispatchEvent('click');
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${out}/claw-${name}-2-down.png` });
  await page.waitForTimeout(2500);
  console.log(name, 'result 1', await page.locator('.claw-result').first().textContent());
  const t = view.prizes[0];
  // Aim on the prize with the arrow keys (0.1 cell steps) from the current aim.
  const aim = await page.evaluate(() => ({ x: 2.6, z: 0 }));
  const dx = Math.round((t.x - aim.x) / 0.1);
  const dz = Math.round((t.z - aim.z) / 0.1);
  for (let i = 0; i < Math.abs(dx); i++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
  for (let i = 0; i < Math.abs(dz); i++) await page.keyboard.press(dz > 0 ? 'ArrowDown' : 'ArrowUp');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/claw-${name}-3-aim.png` });
  await page.locator('.claw-drop').first().dispatchEvent('click');
  await page.waitForTimeout(2300);
  await page.screenshot({ path: `${out}/claw-${name}-4-carry.png` });
  await page.waitForTimeout(2000);
  console.log(name, 'result 2', await page.locator('.claw-result').first().textContent());
  await page.screenshot({ path: `${out}/claw-${name}-5-won.png` });
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
