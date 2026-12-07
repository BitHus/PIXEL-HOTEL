// POLISH 7 DEC P1-P3: frame strips of place switches (square -> tavern, tavern -> land, land -> square) on a fresh game, 412 x 915.
// Usage: node e2e/tools/transitions-p1.mjs [port=5308] [tag=after]  -> docs/art-sheets/transitions-p1/<tag>-*.png
// Each strip: frames at fixed times after the Travel tap; the log line per frame says cover opacity, ribbon text and the place.
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5308';
const tag = process.argv[3] || 'after';
const OUT = fileURLToPath(new URL('../../docs/art-sheets/transitions-p1/', import.meta.url));
const TMP = fileURLToPath(new URL('../../test-results/transitions-p1/strip/', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });
const W = 412, H = 915;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?e2e`);
await wait(4000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
}
await wait(6000);
await page.evaluate(() => { const g = [...document.querySelectorAll('button')].find((x) => /^Got it/.test(x.innerText.trim())); g && g.click(); });
await wait(800);
const click = (re) => page.evaluate((s) => { const rx = new RegExp(s, 'i'); const e = [...document.querySelectorAll('button')].find((x) => x.getBoundingClientRect().width > 0 && [x.getAttribute('aria-label'), x.title, x.innerText.trim()].some((t) => t && rx.test(t))); if (e) e.click(); return !!e; }, re);
async function travel(name) {
  await click('^Worlds');
  await wait(1200);
  if (!(await page.evaluate(() => [...document.querySelectorAll('button')].some((x) => /^Rooms$/.test(x.innerText.trim()) && x.getBoundingClientRect().width > 0)))) { await click('^Travel map$'); await wait(1200); }
  return page.evaluate((s) => { const e = [...document.querySelectorAll('button')].filter((x) => x.innerText.trim().startsWith(s) && x.getBoundingClientRect().width > 200); if (e[0]) { e[0].click(); return true; } return false; }, name);
}
const state = () => page.evaluate(() => {
  const p = window.__ph3d; const f = document.querySelector('.place-fade'); const r = document.querySelector('.place-ribbon');
  const where = p.realm.active ? 'land' : p.places.square()?.inSquare ? 'square' : p.view.room.kind;
  return `${where} cover ${f ? Number(getComputedStyle(f).opacity).toFixed(2) : '-'} ribbon ${r && r.classList.contains('on') ? r.textContent : '-'} guide ${document.querySelector('.g2')?.classList.contains('open') ? 'open' : 'folded'}`;
});
async function strip(name, dest, times) {
  const ok = await travel(dest);
  const t0 = Date.now();
  const files = [];
  for (const ms of times) {
    const left = ms - (Date.now() - t0);
    if (left > 0) await wait(left);
    const at = Date.now() - t0;
    const f = `${TMP}${tag}-${name}-${String(at).padStart(5, '0')}.png`;
    await page.screenshot({ path: f });
    files.push({ f, at, s: await state() });
  }
  console.log(name, ok ? '' : 'NO PIN', files.map((x) => `${x.at}ms ${x.s}`).join('\n  '));
  const w = 206, h = 458;
  const imgs = await Promise.all(files.map((x) => sharp(x.f).resize(w, h).toBuffer()));
  await sharp({ create: { width: w * imgs.length, height: h, channels: 3, background: '#000' } }).composite(imgs.map((input, i) => ({ input, left: i * w, top: 0 }))).png().toFile(`${OUT}${tag}-${name}.png`);
  await wait(5000);
}
const T = [0, 120, 300, 500, 800, 1300, 2000, 3000];
await strip('square-to-tavern', 'Your tavern', T);
await strip('tavern-to-land', 'Your land', [0, 150, 400, 800, 1200, 1800, 2600, 3600]);
await strip('land-to-square', 'Castle Square', T);
console.log('errors', errs);
await b.close();
