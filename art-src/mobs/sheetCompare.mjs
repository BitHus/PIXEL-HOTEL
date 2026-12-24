// Lays a mob over its reference sheet: same angles, same scale. Red = the sheet has it and the model not, blue = the model sticks out.
//   (dev server running)  node art-src/mobs/sheetCompare.mjs <port> <sheet.png> <outdir>
// Per view: the crop of the sheet, the pixel of the mob's origin in it, and how many sheet pixels one unit is.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const [port, sheet, out] = process.argv.slice(2);
const KIND = 'pebble_mite';
const ZOOM = 2; // the views are small on this sheet: everything is compared at twice the size
const PER_UNIT = 205 * ZOOM; // 205 sheet pixels = 1 unit (client/src/three/mobs/pebbleMite.ts PX)
const VIEWS = [
  { side: 'front', box: [718, 32, 245, 192], origin: [832, 225] },
  { side: 'side', box: [975, 32, 270, 192], origin: [1110, 225] },
  { side: 'back', box: [1255, 32, 255, 192], origin: [1399, 225] },
];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/three-gem.html`);
const mod = `/@fs/${resolve('art-src/mobs/sheetView.ts').replace(/\\/g, '/')}`;
const shoot = async (o) => {
  const r = await page.evaluate(async ([m, a]) => (await import(m)).shoot(a), [mod, { kind: KIND, ...o }]);
  return { ...r, png: Buffer.from(r.url.split(',')[1], 'base64') };
};
const raw = (buf) => sharp(buf).ensureAlpha().raw().toBuffer();
const row = [];
for (const v of VIEWS) {
  const [left, top, w0, h0] = v.box;
  const [width, height] = [w0 * ZOOM, h0 * ZOOM];
  const ref = await sharp(sheet).extract({ left, top, width: w0, height: h0 }).resize(width, height).png().toBuffer();
  const r = await shoot({ side: v.side, w: width, h: height, ax: (v.origin[0] - left) * ZOOM, ay: (v.origin[1] - top) * ZOOM, perUnit: PER_UNIT });
  const [a, b] = [await raw(ref), await raw(r.png)];
  const over = Buffer.alloc(width * height * 4);
  let both = 0, any = 0, dc = 0;
  for (let i = 0; i < a.length; i += 4) {
    const c = [a[i], a[i + 1], a[i + 2]];
    const inRef = Math.abs(c[0] - 253) + Math.abs(c[1] - 240) + Math.abs(c[2] - 230) > 90;
    const inMob = b[i + 3] > 127;
    if (inRef || inMob) any++;
    if (inRef && inMob) { both++; dc += (Math.abs(c[0] - b[i]) + Math.abs(c[1] - b[i + 1]) + Math.abs(c[2] - b[i + 2])) / 3; }
    over.set(inRef && inMob ? [150, 150, 150, 255] : inRef ? [228, 59, 68, 255] : inMob ? [0, 153, 219, 255] : [235, 235, 235, 255], i);
  }
  console.log(v.side.padEnd(6), 'silhouette overlap', ((both / any) * 100).toFixed(1) + '%', '| mean colour difference', (dc / both).toFixed(1), 'of 255 |', r.tris, 'tris', r.calls, 'calls');
  const mob = await sharp({ create: { width, height, channels: 4, background: '#cdcdcd' } }).composite([{ input: r.png }]).png().toBuffer();
  writeFileSync(`${out}/${v.side}.png`, mob);
  row.push({ w: width, h: height, pics: [ref, mob, await sharp(over, { raw: { width, height, channels: 4 } }).png().toBuffer()] });
}
const W = row.reduce((s, r) => s + r.w + 8, 0), H = 192 * ZOOM;
let x = 0;
const tiles = [];
for (const r of row) { r.pics.forEach((input, i) => tiles.push({ input, left: x, top: i * (H + 8) })); x += r.w + 8; }
await sharp({ create: { width: W, height: 3 * (H + 8), channels: 4, background: '#cdcdcd' } }).composite(tiles).png().toFile(`${out}/compare.png`);
// Loose poses for a look, from the game's angle: at rest, walking, hidden, waking, dead.
const strip = async (name, list, W2 = 300) => {
  const p = [];
  for (const [i, o] of list.entries()) {
    const r = await shoot({ side: 'game', w: W2, h: W2, ax: W2 / 2, ay: W2 * 0.68, perUnit: W2 * 0.62, bg: '#3a4466', ...o });
    p.push({ input: r.png, left: (i % 8) * W2, top: Math.floor(i / 8) * W2 });
  }
  await sharp({ create: { width: Math.min(8, list.length) * W2, height: Math.ceil(list.length / 8) * W2, channels: 4, background: '#5a6070' } }).composite(p).png().toFile(`${out}/${name}.png`);
};
const poses = [{ t: 0.4 }, { t: 0.4, move: 1 }, { t: 0.57, move: 1 }, { t: 0.4, hidden: 1 }, { t: 0.4, hidden: 0.7 }, { t: 0.4, hidden: 0.5 }, { t: 0.4, hidden: 0.3 }, { t: 0.4, death: 0.7 }];
await strip('poses', [0.7, 3.6].flatMap((turn) => poses.map((pose) => ({ pose, turn }))));
// Eight sides from the game's height and from low by the floor (gaps, loose parts, speckles), then the same in grey clay.
const eight = Array.from({ length: 8 }, (_, i) => ({ turn: (i * Math.PI) / 4, pose: { t: 0.4 } }));
await strip('eight', [...eight, ...eight.map((o) => ({ ...o, from: [0, 0.12, 1] })), ...eight.map((o) => ({ ...o, clay: true }))], 420);
await strip('stones', ['shale', 'clay', 'frost'].map((stone) => ({ stone, turn: 0.55, pose: { t: 0.4 } })), 560);
await browser.close();
