// Artist 9 Dec (claw redesign): the claw cabinet in the tavern (day + night) and the whole play screen at 360x780 and 412x915:
// idle, a running try, the drop, a miss and a win. Usage: node e2e/tools/claw-look.mjs <port> <outdir> [suffix]
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5371';
const out = process.argv[3] ?? '.';
const suf = process.argv[4] ?? '';
const reduce = process.env.REDUCE === '1';
const url = `http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['360', 360, 780], ['412', 412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: reduce ? 'reduce' : 'no-preference' });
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
  // Place a cabinet as close above the avatar as fits, then centre the camera between the two.
  const placed = await page.evaluate(async () => {
    const p = window.__ph3d;
    const a = p.api;
    await a.grantGuide(300);
    const b = await a.buyCatalog('claw_cabinet');
    if (!b) return 'buy refused';
    const me = a.avatarNow();
    const spots = [];
    for (let dy = -160; dy <= 160; dy += 32) for (let dx = -160; dx <= 160; dx += 32) spots.push([me.x + dx, me.y + dy]);
    spots.sort((s, t) => Math.hypot(s[0] - me.x, s[1] - me.y + 64) - Math.hypot(t[0] - me.x, t[1] - me.y + 64));
    for (const [x, y] of spots) {
      const r = await a.placeItem(b.uid, { center: { x, y }, facing: 'down', snap: true });
      if (r && r.some((i) => i.uid === b.uid && i.roomId !== null)) {
        p.view.setItems(r);
        await p.tavern.store.refresh();
        const it = r.find((i) => i.uid === b.uid);
        window.__clawAt = { x: it.x / 32, z: it.y / 32 - 0.5 };
        return `placed at ${x},${y}`;
      }
    }
    return 'no spot';
  });
  console.log(name, 'cabinet', placed);
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1.7));
  await page.evaluate(() => window.__clawAt && window.__ph3d.rig.jumpTo(window.__clawAt));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/room-${name}${suf}-day.png` });
  await page.evaluate(() => window.__ph3d.stage.setNight(true));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/room-${name}${suf}-night.png` });
  await page.evaluate(() => window.__ph3d.stage.setNight(false));
  await page.evaluate(() => window.__ph3d.tavern.openClaw());
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/play-${name}${suf}-0-idle.png` });
  const press = async (gaps) => {
    for (const g of gaps) {
      await page.locator('.claw-drop').first().dispatchEvent('pointerdown');
      await page.waitForTimeout(g);
    }
  };
  // A try: START, run sideways, shoot mid-run.
  await press([900]);
  await page.screenshot({ path: `${out}/play-${name}${suf}-1-run.png` });
  await press([150, 150, 600]);
  await page.screenshot({ path: `${out}/play-${name}${suf}-2-drop.png` });
  await page.waitForTimeout(3500);
  console.log(name, 'result 1', await page.locator('.claw-result').first().textContent());
  await page.screenshot({ path: `${out}/play-${name}${suf}-3-result.png` });
  // Try to win: aim at the first prize with the ideal input (test helper path: the shared motion).
  const ideal = await page.evaluate(async () => {
    const a = window.__ph3d.api;
    const v = await a.getClaw(new Date().getTimezoneOffset());
    return { prizes: v.prizes.map((p) => [p.id, p.rank, +p.x.toFixed(2), +p.z.toFixed(2), +p.hold.toFixed(2)]), free: v.free, tokens: v.tokens };
  });
  console.log(name, 'pile', JSON.stringify(ideal));
  // A timed try at the first common prize (ideal press times from the view's motion numbers, fired inside the page).
  await page.evaluate(async () => {
    const a = window.__ph3d.api;
    const v = await a.getClaw(new Date().getTimezoneOffset());
    const p = v.prizes.find((q) => q.rank === 'common') ?? v.prizes[0];
    const m = v.motion;
    const gaps = [(p.x / m.sweepX) * 1000, (p.z / m.sweepZ) * 1000, m.swingMs / 4];
    const btn = document.querySelector('.claw-drop');
    const down = () => btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    down();
    for (const g of gaps) {
      const t0 = performance.now();
      while (performance.now() - t0 < g) { /* spin to the ms (a timer is late under software GL) */ }
      down();
    }
  });
  await page.waitForTimeout(1900);
  await page.screenshot({ path: `${out}/play-${name}${suf}-4-lift.png` });
  // The drop into the chute and the burst (frames every 350 ms; software GL timing varies).
  await page.waitForTimeout(700);
  for (const k of ['a', 'b', 'c', 'd']) {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/play-${name}${suf}-5-burst${k}.png` });
  }
  await page.waitForTimeout(1500);
  console.log(name, 'result 2', await page.locator('.claw-result').first().textContent());
  await page.screenshot({ path: `${out}/play-${name}${suf}-6-won.png` });
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
