// The mine's rocks beside the owner's sheet: every kind in its three states from the front, the side and the back, then eight sides.
//   (dev server running)  node art-src/mobs/rockSheet.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const [port, out] = process.argv.slice(2);
const KINDS = ['stone', 'dirt', 'clay', 'copper', 'iron', 'mithril', 'crystal', 'coal', 'gold_vein', 'diamond'];
const [W, H] = [220, 190];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${port}/three-gem.html`);
const mod = `/@fs/${resolve('art-src/mobs/rockView.ts').replace(/\\/g, '/')}`;
const shoot = async (o) => {
  const r = await page.evaluate(async ([m, a]) => (await import(m)).shoot(a), [mod, { w: W, h: H, tilt: 0, ...o }]);
  return { ...r, png: Buffer.from(r.url.split(',')[1], 'base64') };
};
const grid = async (name, cols, list, bg) => {
  const tiles = [];
  for (const [i, o] of list.entries()) tiles.push({ input: (await shoot(o)).png, left: (i % cols) * W, top: Math.floor(i / cols) * H });
  await sharp({ create: { width: cols * W, height: Math.ceil(list.length / cols) * H, channels: 4, background: bg } }).composite(tiles).png().toFile(`${out}/${name}.png`);
};
for (const kind of KINDS) {
  const s = [];
  for (const state of [0, 1, 2]) { const r = await shoot({ kind, state, turn: 0 }); s.push(`${r.tris} tris ${r.size.join('x')}`); }
  console.log(kind.padEnd(10), s.join(' | '));
}
await grid('sheet', 9, KINDS.flatMap((kind) => [0, 1, 2].flatMap((state) => [0, 90, 180].map((turn) => ({ kind, state, turn, tilt: 6 })))), '#fdf3e6');
await grid('game', 8, KINDS.flatMap((kind) => [0, 45, 90, 135, 180, 225, 270, 315].map((turn) => ({ kind, state: 0, turn, tilt: 30 }))), '#3a4466');
await grid('hurt', 8, KINDS.flatMap((kind) => [1, 2].flatMap((state) => [0, 90, 180, 270].map((turn) => ({ kind, state, turn, tilt: 30 })))), '#3a4466');
await browser.close();
