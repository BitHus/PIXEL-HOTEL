// DEV: The Last Pour next to his design sheet: the three straight views at the sheet's own scale with the outlines laid over each other
// (red = the sheet has it and we do not, blue = we have it and the sheet does not), the hero, the finishes and the poses.
// Usage: PORT=5877 SHEET=<cellar-golem.png> OUT=<dir> node e2e/tools/last-pour-sheet.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
const { PORT = '5877', OUT = 'test-results/last-pour', SHEET } = process.env;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
const root = process.cwd().replaceAll('\\', '/');
await page.route('**/__golem', (r) => r.fulfill({ contentType: 'text/html', body: `<body><script type="module" src="/@fs/${root}/e2e/tools/last-pour-page.ts"></script></body>` }));
await page.goto(`http://127.0.0.1:${PORT}/__golem`);
await page.waitForFunction(() => window.shoot, null, { timeout: 90000 });
const shoot = async (name, o) => {
  const r = await page.evaluate((a) => window.shoot(a), o);
  const buf = Buffer.from(r.url.split(',')[1], 'base64');
  writeFileSync(`${OUT}/${name}.png`, buf);
  return { buf, tris: r.tris, calls: r.calls };
};
// The sheet's views: crop, the pixel under him, and our turn. 1 unit of the model before its 0.94 scale = 98.5 sheet pixels; drawn 3 times as big.
const Z = 3;
const VIEWS = { front: { left: 732, top: 6, w: 268, h: 262, cx: 868.75, yaw: 0 }, side: { left: 1010, top: 6, w: 210, h: 262, cx: 1140.5, yaw: Math.PI / 2 }, back: { left: 1244, top: 6, w: 272, h: 262, cx: 1383, yaw: Math.PI } };
const FOOT = 269.5;
for (const [name, v] of Object.entries(VIEWS)) {
  const r = await shoot(name, { w: v.w * Z, h: v.h * Z, unit: (98.5 * Z) / 0.94, cx: (v.cx - v.left) * Z, foot: (FOOT - v.top) * Z, yaw: v.yaw, off: ['drop', 'pool'] });
  if (name === 'front') console.log('triangles', r.tris, 'draw calls', r.calls, '(without the drop and its ring)');
  if (!SHEET) continue;
  const ref = await sharp(SHEET).extract({ left: v.left, top: v.top, width: v.w, height: v.h }).resize(v.w * Z).ensureAlpha().raw().toBuffer();
  const our = await sharp(r.buf).ensureAlpha().raw().toBuffer();
  const out = Buffer.alloc(ref.length);
  let both = 0; let miss = 0; let extra = 0;
  for (let i = 0; i < ref.length; i += 4) {
    const a = Math.max(...[0, 1, 2].map((c) => Math.abs(ref[i + c] - ref[c]))) > 38;
    const b = our[i + 3] > 128;
    if (a && b) both++; else if (a) miss++; else if (b) extra++;
    out.set(a && b ? [150, 140, 130, 255] : a ? [228, 59, 68, 255] : b ? [0, 120, 219, 255] : [250, 244, 230, 255], i);
  }
  console.log(name, 'overlap', (both / (both + miss + extra)).toFixed(3), 'missing', (miss / (both + miss)).toFixed(3), 'extra', (extra / (both + extra)).toFixed(3));
  await sharp(out, { raw: { width: v.w * Z, height: v.h * Z, channels: 4 } }).png().toFile(`${OUT}/${name}-over.png`);
  await sharp(SHEET).extract({ left: v.left, top: v.top, width: v.w, height: v.h }).resize(v.w * Z).toFile(`${OUT}/${name}-ref.png`);
}
await shoot('tapside', { w: 210 * Z, h: 262 * Z, unit: (98.5 * Z) / 0.94, cx: 84 * Z, foot: 263.5 * Z, yaw: -Math.PI / 2, off: ['drop', 'pool'] });
await shoot('hero', { w: 760, h: 860, hero: true, yaw: -0.42, unit: 1, cx: 0, foot: 0, pose: { t: 1.3, move: 0.6 } });
for (const f of ['oak', 'claret', 'patina', 'reserve']) await shoot(`finish-${f}`, { w: 420, h: 470, hero: true, yaw: -0.35, unit: 1, cx: 0, foot: 0, opts: { finish: f }, pose: { t: 1.3 } });
const POSES = { idle: { t: 1.3 }, walk1: { t: 0.35, move: 1 }, walk2: { t: 1.02, move: 1 }, 'melee-up': { t: 1, windup: 1 }, 'melee-hit': { t: 1, strike: 0.4 }, 'slam-up': { t: 1, windup: 1, act: 'slam' }, 'slam-hit': { t: 1, strike: 0.4, act: 'slam' }, 'rain-up': { t: 1, windup: 1, act: 'rain' }, stuck: { t: 1, dazed: 1 }, death1: { t: 1, death: 0.24 }, death2: { t: 1, death: 0.5 }, death3: { t: 1, death: 0.8 } };
for (const [n, pose] of Object.entries(POSES)) await shoot(`pose-${n}`, { w: 380, h: 420, hero: true, yaw: 0.35, unit: 1, cx: 0, foot: 0, pose });
for (const [i, yaw] of [0, 90, 180, 270].entries()) await shoot(`turn-${i}`, { w: 380, h: 420, hero: true, yaw: (yaw * Math.PI) / 180, unit: 1, cx: 0, foot: 0, pose: { t: 1.3 }, opts: { standout: true } });
const king = await shoot('king', { kind: 'bone_king', w: 760, h: 860, hero: true, yaw: -0.42, unit: 1, cx: 0, foot: 0 });
console.log('Bone King for scale: triangles', king.tris, 'draw calls', king.calls);
const grid = async (names, cols, w, h, file) => {
  const parts = await Promise.all(names.map(async (n, i) => ({ input: await sharp(`${OUT}/${n}.png`).resize(w, h, { fit: 'contain', background: '#faf4e6' }).flatten({ background: '#faf4e6' }).toBuffer(), left: (i % cols) * w, top: Math.floor(i / cols) * h })));
  await sharp({ create: { width: cols * w, height: Math.ceil(names.length / cols) * h, channels: 3, background: '#faf4e6' } }).composite(parts).png().toFile(`${OUT}/${file}.png`);
};
if (SHEET) await grid(['front-ref', 'side-ref', 'back-ref', 'front', 'side', 'back', 'front-over', 'side-over', 'back-over'], 3, 500, 490, 'compare');
await grid(Object.keys(POSES).map((n) => `pose-${n}`), 4, 380, 420, 'poses');
await grid(['finish-oak', 'finish-claret', 'finish-patina', 'finish-reserve'], 4, 420, 470, 'finishes');
await browser.close();
