// GP3-5 TOOL SWEEPS (coder, 3 Dec): headless, ?world=one. A steel pickaxe goes into the state, the realm opens, the mouse hovers the
// ground block in front of the avatar: the punch outline + 2 dotted sweep outlines show; one swing series breaks the line of 3;
// Settings shows 'Sweep: On' next to Quick break. Usage: node e2e/_sweeps.mjs <port> <outDir> [W] [H]
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? '.';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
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
await page.waitForTimeout(3000);
await click('button:has-text("Thanks")');
await page.evaluate(() => {
  const a = window.__ph3d.api;
  a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'steel_pickaxe'] } };
});
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(5000);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));
await page.evaluate(() => window.__ph3d.realm.zoom?.(0.8));
await page.waitForTimeout(1000);

// Find a straight run of 3 breakable ground blocks next to the feet (x or z, both signs), at feet level - 1, with air above.
const line = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e;
  const f = r.cell;
  const solid = (x, y, z) => !['air', 'water', 'bedrock', 'lava'].includes(r.kindAt(x, y, z));
  for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const cells = [1, 2, 3].map((i) => ({ x: f.x + dx * i, y: f.y - 1, z: f.z + dz * i }));
    if (cells.every((c) => solid(c.x, c.y, c.z) && r.kindAt(c.x, c.y + 1, c.z) === 'air')) return cells;
  }
  return null;
});
check('a line of 3 ground blocks next to the feet', line !== null, JSON.stringify(line));
if (line) {
  const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), line[0]);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/sweep-ghost-${W}.png` });
  // Real taps on the block until it breaks (each press is one punch; the client view refreshes like in play).
  const kindsNow = () => page.evaluate((cs) => cs.map((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z)), line);
  for (let i = 0; i < 12; i++) {
    await page.mouse.down();
    await page.waitForTimeout(40);
    await page.mouse.up();
    await page.waitForTimeout(380);
    if ((await kindsNow())[0] === 'air') break;
  }
  await page.waitForTimeout(500);
  const kinds = await kindsNow();
  check('steel broke the line of 3 with real taps', kinds.every((k) => k === 'air'), JSON.stringify(kinds));
  await page.mouse.move(W / 2, H / 2 - 40);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/sweep-after-${W}.png` });
}
// Settings: the Sweep row sits next to Quick break.
const rows = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent ?? '').filter((t) => /^(Quick break|Sweep):/.test(t)));
check('Settings rows Quick break + Sweep', rows.length === 2 && /Sweep: On/.test(rows[1] ?? ''), JSON.stringify(rows));
check('0 console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
