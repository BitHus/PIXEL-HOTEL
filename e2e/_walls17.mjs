// Walls 17 Dec (artist): crypt and mine wall shots at 412x915 and 360x780, ONE browser. node e2e/_walls17.mjs <tag> [port]
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'before';
const PORT = process.argv[3] || '5480';
const OUT = 'docs/art-sheets/walls-17dec/raw';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0`;
for (const [W, H] of (process.argv[5] === 'one' ? [[412, 915]] : [[412, 915], [360, 780]])) for (const place of (process.argv[4] || 'crypt,mine').split(',')) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const log = [];
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${W}-${n}.png`, scale: 'css' });
  const dismiss = async () => {
    for (const t of ['Continue', 'Thanks', 'Got it', 'OK']) {
      const l = page.locator(`button:visible:has-text("${t}")`).first();
      if (await l.count()) { await l.tap().catch(() => {}); await page.waitForTimeout(800); }
    }
  };
  await page.goto(BASE); await page.waitForTimeout(5000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
  }
  await page.waitForTimeout(6000);
  // Level 12 so mine and crypt are open.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('ph3d:') && /save\.v\d+$/.test(x));
    const j = JSON.parse(localStorage.getItem(k));
    j.state.player.level = 12; j.state.player.xp = 99999;
    localStorage.setItem(k, JSON.stringify(j));
  });
  {
    await page.goto(BASE); await page.waitForTimeout(7000); await dismiss();
    await page.evaluate((p) => { void window.__ph3d[p].askEnter(); }, place); await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /^(Enter|Go)/ }).first().click().catch(() => console.log('no enter', place));
    await page.waitForTimeout(4500); await dismiss();
    await shot(`${place}-a`);
    // Walk a few steps (a tap ahead on the floor) and shoot again: more walls in view and the cut-away in play.
    for (const [x, y, n] of [[W * 0.5, H * 0.3, 'b'], [W * 0.2, H * 0.55, 'c']]) {
      await page.touchscreen.tap(x, y); await page.waitForTimeout(2600);
      await shot(`${place}-${n}`);
    }
    await page.evaluate((p) => { try { window.__ph3d[p].leave?.(); } catch {} }, place);
    await page.waitForTimeout(800);
  }
  console.log(W, log);
  await ctx.close();
}
await b.close();
