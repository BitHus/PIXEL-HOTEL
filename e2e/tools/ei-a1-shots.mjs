// EI-A1 rarity ladder: gallery shots of the 7 pack pieces (?rows=ei) on a dev port, and the before/after sheet.
//   node e2e/tools/ei-a1-shots.mjs shots <outdir> <tag>        (ONE browser; PORT env, default 5341)
//   node e2e/tools/ei-a1-shots.mjs sheet <outdir> <out.png>    (before-*.png + after-*.png -> one sheet)
// Rows: big (front + back, labels), phone (front only, the doll about 70 px tall), black shapes (front, no labels), night.
import { chromium } from 'playwright';
import sharp from 'sharp';

const [mode, out, tag] = process.argv.slice(2);
const port = process.env.PORT ?? '5341';
// The row runs along the camera's right vector from the origin: centre on its middle.
const centre = (len) => `cx=${(len * Math.SQRT1_2).toFixed(2)}&cz=${(-len * Math.SQRT1_2).toFixed(2)}`;
const SHOTS = [
  ['big', `rows=ei&zoom=74&${centre(9.9)}`, 1640, 360],
  ['phone', `rows=ei&back=0&lbl=0&zoom=46&${centre(5.4)}`, 600, 120],
  ['sil', `rows=ei&back=0&sil=1&zoom=46&${centre(5.4)}`, 600, 120],
  ['night', `rows=ei&back=0&night=1&zoom=74&${centre(5.4)}`, 940, 230],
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
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${out}/${tag}-${name}.png` });
    await ctx.close();
  }
  console.log('errors', errors.length, errors.slice(0, 3));
  await browser.close();
} else if (mode === 'close') {
  // A close look at pieces <from>..<to> of the row (front + back): node ei-a1-shots.mjs close <out.png> <from> <to> [extra query]
  const [, , a, b, extra = ''] = process.argv.slice(2);
  const mid = (((Number(a) + Number(b)) / 2) * 84) / 32 + 0.6;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 330 } })).newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=ei&zoom=150&lbl=0&${centre(mid)}${extra}`);
  await page.waitForTimeout(4000);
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
  const img = async (file, scale = 1, left = 0, cropH = 0, cropTop = 0, cropBig = 0) => {
    const meta = await sharp(file).metadata();
    if (cropBig) cropH = cropBig;
    const src = cropH ? sharp(await sharp(file).extract({ left: 0, top: cropTop, width: meta.width, height: cropH }).toBuffer()) : sharp(file);
    const w = Math.round(meta.width * scale);
    const h = Math.round((cropH || meta.height) * scale);
    const buf = await src.resize(w, h, { kernel: 'nearest' }).toBuffer();
    parts.push({ input: buf, top: y, left });
    return h;
  };
  head('EI-A1 RARITY LADDER: the 7 pack pieces (plain doll, hoodie C, jerkin R, kilt R, breeches R, wayfarer cloak UR, moonweave UR, ember robe L)', 44, 20);
  for (const t of ['before', 'after']) {
    head(`${t.toUpperCase()}: game camera, front + back`);
    y += await img(`${out}/${t}-big.png`, 1, 0, 0, 110, 190);
    head(`${t.toUpperCase()}: phone size (1x, doll about 60 px; real phone pixels)  |  black shapes (glints left out)`, 36, 18);
    const h1 = await img(`${out}/${t}-phone.png`, 1, 0, 100);
    await img(`${out}/${t}-sil.png`, 1, 610, 100);
    await img(`${out}/${t}-phone.png`, 0.5, 1220, 100);
    y += h1 + 6;
    head(`${t.toUpperCase()}: night, front`, 30, 16);
    y += await img(`${out}/${t}-night.png`, 1, 0);
    y += 10;
  }
  await sharp({ create: { width: W, height: y, channels: 4, background: '#262b44' } }).composite(parts).png().toFile(tag);
  console.log('sheet', tag, W, y);
}
