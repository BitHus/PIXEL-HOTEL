// City ground 17 Dec (artist, OP-12): flat texture dumps + square / street / exit shots at 412x915, ONE browser.
// node e2e/_cityground17.mjs <tag> [port] [snow|plain]
import { chromium } from 'playwright';
import fs from 'node:fs';
const TAG = process.argv[2] || 'before';
const PORT = process.argv[3] || '5491';
const MODE = process.argv[4] || 'plain';
const OUT = 'docs/art-sheets/city-ground-17dec/raw'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const W = 412, H = 915;
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
await page.addInitScript((mode) => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  if (mode === 'plain') {
    // A day in early November (no midwinter snow, no festival): shift the clock back 41 days.
    const shift = -41 * 86400000;
    const D = Date;
    const now = () => D.now() + shift;
    class FD extends D { constructor(...a) { if (a.length === 0) super(now()); else super(...a); } static now() { return now(); } }
    globalThis.Date = FD;
  }
}, MODE);
const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${MODE}-${n}.png`, scale: 'css' });
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0`;
await page.goto(BASE); await page.waitForTimeout(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
}
await page.waitForTimeout(6000);
// The flat ground texture (what the whole town is painted with).
const png = await page.evaluate(async (snow) => {
  const m = await import('/src/three/square/townGround3d.ts');
  const s = await import('/@fs/' + 'C:/Users/ajren/pb-ground/shared/src/index.ts').catch(() => null);
  const cols = 48, rows = 36;
  const t = m.townGroundTexture(cols, rows, { snow });
  return t.image.toDataURL('image/png');
}, MODE === 'snow');
fs.writeFileSync(`${OUT}/${TAG}-${MODE}-texture.png`, Buffer.from(png.split(',')[1], 'base64'));
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Later']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) { await l.tap().catch(() => {}); await page.waitForTimeout(600); }
  }
};
await dismiss();
await page.evaluate(() => window.__ph3d.places.square()?.enter('arch'));
await page.waitForTimeout(6000); await dismiss();
await shot('a-arch');
if (process.argv[5] === 'tex') { await b.close(); process.exit(0); }
await page.evaluate(() => window.__ph3d.rig.zoomBy(0.55)); await page.waitForTimeout(800);
await shot('b-arch-wide');
// Walk north to the plaza, then along the streets.
const walk = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await page.waitForTimeout(700); };
await walk('w', 2600); await shot('c-plaza');
await walk('a', 3500); await shot('d-west');
await walk('a', 3500); await shot('e-west-far');
await walk('d', 7000); await walk('d', 3500); await shot('f-east');
await walk('w', 3000); await shot('g-north-east');
console.log(log);
await b.close();
