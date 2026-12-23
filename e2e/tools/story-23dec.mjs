// STORY 23 DEC: chapter 1 of the frog's story as a brand-new player on a phone. node e2e/tools/story-23dec.mjs <port> <outDir> [WxH]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const PORT = process.argv[2] ?? '5561';
const OUT = process.argv[3] ?? 'test-results/story';
const [W, H] = (process.argv[4] ?? '360x780').split('x').map(Number);
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const phone = W < 700;
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => {
  await page.screenshot({ path: `${OUT}/${n}.png`, scale: 'css' });
  console.log(n, await page.evaluate(() => document.querySelector('.g2:not([hidden]) .g2-sentence')?.textContent ?? '(no card)'));
};
// ?e2e hides the talks (the smoke tests tap at once); &story=1 brings them back beside the test hook.
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&story=1`);
await page.locator('button:has-text("Open my tavern")').first().waitFor({ timeout: 90000 });
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await wait(500);
await page.locator('button:has-text("Open my tavern")').first().dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
for (const s of [1, 3, 6]) { await wait(s === 1 ? 1000 : s === 3 ? 2000 : 3000); await shot(`01-start-${s}s`); }
if (process.argv[5] !== 'start') {
  const next = async () => { const n = page.locator('.g2-next:visible'); if (await n.count()) { await n.tap().catch(() => n.click()); await wait(700); return true; } return false; };
  const talk = async (name) => { for (let i = 0; i < 24 && !(await page.locator('.g2-next:visible').count()); i++) await wait(250); await wait(700); await shot(name); while (await next()); await wait(500); };
  const guide = () => page.evaluate(() => JSON.parse(localStorage.getItem('ph3d:pixel-hotel.guide-v2')));
  while (await next());
  await wait(800); await shot('02-walk');
  const tapFloor = async () => { const p = await page.evaluate(() => { const m = window.__ph3d.me.c.root.position.clone(); m.x += 2; return window.__ph3d.rig.toScreen(m); }); await page.touchscreen.tap(p.x, p.y).catch(() => page.mouse.click(p.x, p.y)); };
  await tapFloor(); await wait(2600); await shot('03-turn');
  await page.keyboard.down('c'); await wait(700); await page.keyboard.up('c');
  await talk('04-ember'); await wait(1500); await shot('05-cold-hearth');
  const hearth = await page.evaluate(() => { const w = window.__ph3d.view.world.hearthAt; const v = window.__ph3d.me.c.root.position.clone(); v.set(w.x, 0.7, w.z); return window.__ph3d.rig.toScreen(v); });
  console.log('hearth px', JSON.stringify(hearth));
  await page.touchscreen.tap(hearth.x, hearth.y).catch(() => page.mouse.click(hearth.x, hearth.y));
  await wait(1200); await shot('06-walking-to-hearth');
  await talk('07-lit'); await wait(1200); await shot('08-guest');
  console.log(JSON.stringify(await guide()));
  for (let i = 0; i < 60 && !(await page.locator('.orders-strip:not([hidden]) .orders-chip').count()); i++) await wait(500);
  const chip = page.locator('.orders-strip:not([hidden]) .orders-chip').first();
  const chipIs = async (st) => { for (let i = 0; i < 60; i++) { if ((await chip.count()) && (await chip.getAttribute('data-state')) === st) return true; await wait(250); } return false; };
  await chip.dispatchEvent('click'); console.log('pouring', await chipIs('pouring')); await shot('09-at-tap');
  await page.mouse.move(W / 2, H * 0.55); await page.mouse.down(); await wait(1300); await page.mouse.up();
  console.log('ready', await chipIs('ready')); await chip.dispatchEvent('click').catch(() => {}); await wait(5000); await talk('10-served');
  await shot('11-brew');
  console.log(JSON.stringify(await guide()));
  await page.evaluate(async () => { const a = window.__ph3d.api; const u = a.state.items.find((i) => i.typeId === 'brewing_barrel').uid; await a.startBrew?.(u, 'root_ale'); });
  await talk('12-chapter-end'); await wait(1500); await shot('13-after');
  console.log(JSON.stringify(await guide()));
  // The way back is said once in the woodland.
  await page.evaluate(() => { const p = window.__ph3d.places; return p.goPlace ? p.goPlace('woods') : (p.go ?? p.travel)?.('woods'); });
  await wait(4500); await shot('14-woods'); await wait(6000); await shot('15-woods-later');
  // An existing player (guide over): the hearth burns, the frog lives beside it and talks when tapped.
  await page.evaluate(() => { window.dispatchEvent(new CustomEvent('guide-skip-all')); return window.__ph3d.places.openKind('shop', true); });
  await wait(5000); await shot('16-old-player');
  const got = page.locator('button:has-text("Got it"):visible'); if (await got.count()) { await got.first().dispatchEvent('click'); await wait(900); }
  const f = await page.evaluate(() => { const w = window.__ph3d.view.world.hearthAt; const v = window.__ph3d.me.c.root.position.clone(); let o = null; window.__ph3d.stage.scene.traverse?.((x) => { if (x.name === 'guide-frog') o = x; }); if (o) v.copy(o.position); else v.set(w.x + 1, 0, w.z + 1.5); v.y += 0.4; return window.__ph3d.rig.toScreen(v); });
  console.log('frog', JSON.stringify(f)); await shot('16b-frog-home');
  await page.touchscreen.tap(f.x, f.y).catch(() => page.mouse.click(f.x, f.y)); await wait(900); await shot('17-frog-tapped');
}
await b.close();
