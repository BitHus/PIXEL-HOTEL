// Artist RUN 3D-3 look shots: crypt + mine at phone and desktop; gestures on the avatar. Usage: node shot.mjs <outdir> <tag> [places]
import { chromium } from 'playwright';
const out = process.argv[2];
const tag = process.argv[3] ?? 'x';
const places = (process.argv[4] ?? 'crypt,mine').split(',');
const sizes = (process.argv[5] ?? 'p,d').split(',');
const url = `http://localhost:5288/three.html?notitle&e2e`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['p', 360, 780], ['d', 1280, 800]]) {
  if (!sizes.includes(name)) continue;
  for (const place of places) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'p', deviceScaleFactor: name === 'p' ? 2 : 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => { window.__noApron = true; });
    await page.goto(url);
    await page.waitForTimeout(2500);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.dispatchEvent('click');
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(3500);
    const ok = await page.evaluate(async (place) => {
      const g = window.__ph3d;
      g.api.state.player.level = 5;
      if (window.__noApron) g.me.setApron?.(false);
      if (place === 'mine') {
        const r = await g.api.mineStart();
        if (r) await g.mine.enter(r, false);
        return !!r;
      }
      const r = await g.api.dungeonStart([]);
      if (r) await g.crypt.enter(r, false);
      return !!r;
    }, place);
    await page.waitForTimeout(4500);
    const S = (n) => page.screenshot({ path: `${out}/${tag}-${name}-${place}-${n}.png` });
    await S('0');
    const calls = await page.evaluate((place) => window.__ph3d[place].calls?.(), place);
    // Gestures: frames through each.
    const gests = place === 'crypt' ? ['swing', 'death'] : ['chop'];
    for (const gname of gests) {
      const okG = await page.evaluate((gname) => { try { window.__ph3d.me.c.gesture(gname, gname === 'death' ? 99999 : 400); return true; } catch (e) { return String(e); } }, gname);
      for (const ms of gname === 'death' ? [600] : [60, 130, 220]) {
        await page.waitForTimeout(ms === 60 ? 60 : 70);
        await S(`g-${gname}-${ms}`);
      }
      await page.evaluate(() => window.__ph3d.me.c.gesture(null));
      await page.waitForTimeout(400);
      console.log(name, place, gname, okG);
    }
    console.log(name, place, 'entered', ok, 'calls', calls, 'errors', errors.length, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
}
await browser.close();
