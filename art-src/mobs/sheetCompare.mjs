// Lays a mob over its reference sheet: same angles, same scale. Red = the sheet has it and the model not, blue = the model sticks out.
//   (dev server running)  node art-src/mobs/sheetCompare.mjs <port> <sheet.png> <outdir>
// Per view: the crop of the sheet, the pixel of the mob's origin in it, and how many sheet pixels one unit is.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const [port, sheet, out] = process.argv.slice(2);
const KIND = 'pebble_mite';
const PER_UNIT = 385; // the sheet's figure is 385 px tall = 1 unit
const VIEWS = [
  { side: 'front', box: [30, 20, 360, 412], origin: [211, 424] },
  { side: 'side', box: [394, 20, 350, 412], origin: [570, 424] },
  { side: 'back', box: [776, 20, 356, 412], origin: [954, 424] },
  { side: 'top', box: [1160, 60, 330, 380], origin: [1325, 256] },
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
  const [left, top, width, height] = v.box;
  const ref = await sharp(sheet).extract({ left, top, width, height }).png().toBuffer();
  const r = await shoot({ side: v.side, w: width, h: height, ax: v.origin[0] - left, ay: v.origin[1] - top, perUnit: PER_UNIT });
  const [a, b] = [await raw(ref), await raw(r.png)];
  const over = Buffer.alloc(width * height * 4);
  let both = 0, any = 0, dc = 0;
  for (let i = 0; i < a.length; i += 4) {
    const c = [a[i], a[i + 1], a[i + 2]];
    const inRef = Math.max(...c) - Math.min(...c) > 12 || Math.abs(c[1] - 205) > 30;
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
const W = row.reduce((s, r) => s + r.w + 8, 0), H = 412;
let x = 0;
const tiles = [];
for (const r of row) { r.pics.forEach((input, i) => tiles.push({ input, left: x, top: i * (H + 8) })); x += r.w + 8; }
await sharp({ create: { width: W, height: 3 * (H + 8), channels: 4, background: '#cdcdcd' } }).composite(tiles).png().toFile(`${out}/compare.png`);
// Loose poses for a look: the game's angle at rest, walking, hidden, fright, hurt, dead.
const poses = [['idle', { t: 0.4 }], ['walk1', { t: 0.4, move: 1 }], ['walk2', { t: 0.57, move: 1 }], ['hiding .5', { t: 0.4, hidden: 0.5 }], ['hidden', { t: 0.4, hidden: 1 }], ['windup', { t: 0.4, windup: 1 }], ['death .35', { t: 0.4, death: 0.35 }], ['death .7', { t: 0.4, death: 0.7 }]];
const p = [];
for (const [i, [, pose]] of poses.entries()) for (const [j, turn] of [0.5, 3.6].entries()) {
  const r = await shoot({ side: 'game', w: 300, h: 300, ax: 150, ay: 215, perUnit: 200, pose, turn });
  writeFileSync(`${out}/pose-${i}-${j}.png`, r.png);
  p.push({ input: r.png, left: i * 300, top: j * 300 });
}
await sharp({ create: { width: poses.length * 300, height: 600, channels: 4, background: '#5a6070' } }).composite(p).png().toFile(`${out}/poses.png`);
await browser.close();
