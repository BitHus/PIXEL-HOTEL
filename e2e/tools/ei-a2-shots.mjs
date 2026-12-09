// EI-A2 new slot art: gallery shots of the 14 EI-R2 pieces + 2 sets (?rows=r2) on a dev port, and the before/after sheet.
//   node e2e/tools/ei-a2-shots.mjs shots <outdir> <tag>        (ONE browser; PORT env, default 5364)
//   node e2e/tools/ei-a2-shots.mjs sheet <outdir> <out.png>    (before-*.png + after-*.png -> one sheet)
//   node e2e/tools/ei-a2-shots.mjs close <out.png> <from> <to> (a close look at pieces from..to, front + back)
// Row order (gallery3d.ts r2): plain, bedroll, short cape, moth wings, tankard, hand lantern, orb staff, spectacles, clogs,
// pointed shoes, poncho, bell skirt, long scarf, ruff, pointed hat, hedge witch set, brewmaster set (17).
import { chromium } from 'playwright';
import sharp from 'sharp';

const [mode, out, tag] = process.argv.slice(2);
const port = process.env.PORT ?? '5364';
const centre = (len) => `cx=${(len * Math.SQRT1_2).toFixed(2)}&cz=${(-len * Math.SQRT1_2).toFixed(2)}`;
const STEP = 84 / 32; // one piece (front + back) along the row
const PSTEP = 46 / 32; // one piece, front only
const SHOTS = [
  ['big-a', `rows=r2&zoom=74&${centre(STEP * 4 + 0.6)}`, 1640, 330],
  ['big-b', `rows=r2&zoom=74&${centre(STEP * 12.5 + 0.6)}`, 1640, 330],
  ['phone', `rows=r2&back=0&lbl=0&zoom=40&${centre(PSTEP * 8)}`, 1000, 110],
  ['sil', `rows=r2&back=0&sil=1&zoom=40&${centre(PSTEP * 8)}`, 1000, 110],
  ['night', `rows=r2&back=0&night=1&zoom=60&${centre(PSTEP * 8)}`, 1500, 170],
];

if (mode === 'shots') {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const [name, q, w, h] of SHOTS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`http://localhost:${port}/three-avatars.html?${q}`);
    await page.waitForTimeout(4500);
    await page.screenshot({ path: `${out}/${tag}-${name}.png` });
    await ctx.close();
  }
  console.log('errors', errors.length, errors.slice(0, 3));
  await browser.close();
} else if (mode === 'close') {
  const [, , a, b, extra = ''] = process.argv.slice(2);
  const mid = ((Number(a) + Number(b)) / 2) * STEP + 0.6;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 360 } })).newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=r2&zoom=150&lbl=0&${centre(mid)}${extra}`);
  await page.waitForTimeout(4500);
  await page.screenshot({ path: out });
  await browser.close();
} else if (mode === 'sheet') {
  const W = 1640;
  const text = (s, w, h, size = 20, fill = '#ead4aa') =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="8" y="${Math.round(h * 0.72)}" font-family="sans-serif" font-weight="700" font-size="${size}" fill="${fill}">${s}</text></svg>`);
  const parts = [];
  let y = 0;
  const head = (s, h = 40, size = 22) => {
    parts.push({ input: text(s, W, h, size), top: y, left: 0 });
    y += h;
  };
  const img = async (file, scale = 1, left = 0) => {
    const meta = await sharp(file).metadata();
    const w = Math.round(meta.width * scale);
    const h = Math.round(meta.height * scale);
    parts.push({ input: await sharp(file).resize(w, h, { kernel: 'nearest' }).toBuffer(), top: y, left });
    return h;
  };
  head('EI-A2 NEW SLOT ART: the 14 EI-R2 pieces + two sets (plain, bedroll C, short cape R, moth wings L, tankard C, hand lantern R, orb staff UR, spectacles C, clogs C, pointed shoes C, poncho C, bell skirt C, scarf C, ruff R, pointed hat R, sets)', 44, 15);
  for (const t of ['before', 'after']) {
    head(`${t.toUpperCase()}: game camera, front + back`);
    y += await img(`${out}/${t}-big-a.png`);
    y += await img(`${out}/${t}-big-b.png`);
    head(`${t.toUpperCase()}: phone size (1x, doll about 45 px)  |  black shapes (glints left out) below`, 34, 17);
    y += await img(`${out}/${t}-phone.png`);
    y += await img(`${out}/${t}-sil.png`);
    head(`${t.toUpperCase()}: night, front`, 30, 16);
    y += await img(`${out}/${t}-night.png`);
    y += 10;
  }
  await sharp({ create: { width: W, height: y, channels: 4, background: '#262b44' } }).composite(parts).png().toFile(tag);
  console.log('sheet', tag, W, y);
}
if (mode === 'audit') {
  // r3 review of every wearable: node ei-a2-shots.mjs audit <out.png> <slot>  (gallery ?rows=audit: front / side / back per piece)
  const [, , slot] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1200 } })).newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=audit&slot=${slot}&per=4&zoom=100&cx=7.2&cz=7.03&yaw=0`);
  await page.waitForTimeout(5000);
  await page.screenshot({ path: out });
  await browser.close();
}
if (mode === 'review') {
  // r3 review: node ei-a2-shots.mjs review <out.png> <id,id,...> [extra query]   (front + back of each piece, game camera, close)
  const [, , list, extra = ''] = process.argv.slice(2);
  const n = list.split(',').length + 1;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const z = Number(process.env.ZOOM ?? 72);
  const page = await (await browser.newContext({ viewport: { width: Math.min(2400, Math.round((110 + n * 190) * z / 72)), height: Math.round(300 * z / 72) } })).newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=ids&ids=${list}&zoom=${z}&lbl=1&${centre(((n - 1) / 2) * STEP + 0.6)}${extra}`);
  await page.waitForTimeout(4500);
  await page.screenshot({ path: out });
  await browser.close();
}
