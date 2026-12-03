// Q9 dodge + Q10 attack button (coder, 1 Dec): shots of the crypt (or MODE=mine the dig mine) at 360x780 and 1280x800 with the Attack and
// Dodge discs, a slime winding up (red ground mark), a held attack and a roll. Prints hits seen and console errors.
// Usage: node e2e/tools/fightbuttons.mjs <port> <outdir>   (dev server: npm run dev -w client -- --port <port>; chromium from PW_CHROME)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5321';
const out = process.argv[3] ?? 'test-results/fb';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const mine = process.env.MODE === 'mine';

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${mine ? 'mine-' : ''}${name}-${n}.png` });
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
  if (mine) {
    await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  } else await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(2500);
  // A tough slime right next to the avatar (it winds up at once: the red ground mark).
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const p = run.player; p.hp = p.maxHp = 999;
    run.enemies.push({ id: 990, kind: 'slime', mimic: false, hp: 400, maxHp: 400, x: p.x + 30, y: p.y, windupMs: 0, cooldownMs: 0, path: [], repathMs: 0 });
  });
  await page.waitForTimeout(500);
  await S('01-windup');
  const hp = () => page.evaluate(() => { const r = window.__ph3d.api.state.run; return `${r?.enemies.find((e) => e.id === 990)?.hp ?? -1} (hits ${r?.player.hitCount ?? 0}, t ${r?.timeMs})`; });
  const before = await hp();
  // Hold the Attack disc 1.2 s (phone: touch pointer; desk: the F key).
  const place = mine ? '.fb3d-mine' : '.fb3d-crypt';
  const atk = page.locator(`${place} .fb3d-attack`);
  const box = await atk.boundingBox();
  if (name === 'phone' && box) {
    await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
    await page.waitForTimeout(1200);
    await S('02-holding');
    await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  } else {
    await page.keyboard.down('f');
    await page.waitForTimeout(1200);
    await S('02-holding');
    await page.keyboard.up('f');
  }
  const after = await hp();
  await page.waitForTimeout(600);
  const still = await hp();
  // Dodge: the disc on the phone, Space on the desk; a shot mid-roll and one after.
  const y0 = await page.evaluate(() => ({ x: window.__ph3d.api.state.run.player.x, y: window.__ph3d.api.state.run.player.y }));
  if (name === 'phone') await page.locator(`${place} .fb3d-dodge`).dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch', isPrimary: true });
  else await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  await S('03-roll');
  await page.waitForTimeout(400);
  await S('04-after-roll');
  const y1 = await page.evaluate(() => ({ x: window.__ph3d.api.state.run.player.x, y: window.__ph3d.api.state.run.player.y }));
  console.log(name, `slime hp ${before} -> ${after} (held 1.2 s) -> ${still} (released 0.6 s); roll moved ${Math.round(Math.hypot(y1.x - y0.x, y1.y - y0.y))} px; boxes`, JSON.stringify(box), 'errors:', errors.length, errors.slice(0, 5).join(' | '));
  await ctx.close();
}
await browser.close();
