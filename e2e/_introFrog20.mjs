// Intro + guide frog shots (artist 18 Dec; 20 Dec merge: OUT env, RM=1 reduced motion). ONE browser. node e2e/_introFrog18.mjs <tag> <title|guide> [port] [WxH] [query]
// title: the title screen at 1.5 s, 3.5 s and 5.5 s (the greeting), then Play mid play-out. guide: a new game to the guide card
// (the frog face on the disc, small; the card opened = big + bubble) and, after 22 s without progress, the 3D frog in the tavern.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const TAG = process.argv[2] || 'a';
const MODE = process.argv[3] || 'title';
const PORT = process.argv[4] || '5533';
const [W, H] = (process.argv[5] || '412x915').split('x').map(Number);
const Q = process.argv[6] || '';
const OUT = process.env.OUT || 'docs/art-sheets/intro-frog-20dec';
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const phone = W < 700;
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block', reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${n}.png`, scale: 'css' });
const wait = (ms) => page.waitForTimeout(ms);
if (MODE === 'title') {
  const t0 = Date.now();
  await page.goto(`http://localhost:${PORT}/three.html?stage=0${Q}`);
  await page.waitForSelector('.title3d canvas', { timeout: 30000 });
  console.log('title canvas after ms', Date.now() - t0);
  await wait(1500); await shot('title-1');
  await wait(2200); await shot('title-2');
  await wait(1700); await shot('title-3');
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
  console.log('fps', fps);
  await page.locator('.title3d-play').click({ force: true });
  await wait(500); await shot('title-play');
} else {
  await page.goto(`http://localhost:${PORT}/three.html?notitle&stage=0${Q}`);
  await wait(5000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
    await wait(800);
    await page.getByText('Open my tavern').click().catch(() => {});
  }
  await wait(7000);
  await shot('guide-small');
  await page.locator('.g2-btn').first().click().catch(() => {});
  await wait(600); await shot('guide-open');
  for (let i = 0; i < Number(process.env.SKIPS || 0); i++) {
    if (!(await page.locator('.g2.open').count())) await page.locator('.g2-btn').first().click().catch(() => {});
    await wait(500);
    await page.locator('.g2-skip').first().dispatchEvent('pointerdown').catch(() => {});
    await page.locator('.g2-skip').first().dispatchEvent('pointerup').catch(() => {});
    await wait(2500);
    await shot(`guide-skip${i}`);
  }
  if (await page.locator('.g2.open').count()) await page.locator('.g2-btn').first().click().catch(() => {});
  await wait(24000); await shot('guide-frog3d');
  await wait(3000); await shot('guide-frog3d-b');
}
await b.close();
