// Blocky avatar pictures, all steps: export (tsx), render (Blender headless), then background, titles, labels and a
// phone-size strip with sharp.   node art-src/blocky/sheet.mjs [sheet|gallery]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const BLENDER = 'C:/Program Files/Blender Foundation/Blender 5.0/blender.exe';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const which = process.argv[2] ?? 'sheet';
const work = join(tmpdir(), 'pb-blocky');
const out = 'C:/Users/ajren/Desktop/PocketBarrel-styletest/blocky';
mkdirSync(work, { recursive: true });
mkdirSync(out, { recursive: true });

execFileSync(process.execPath, [join(root, 'node_modules/tsx/dist/cli.mjs'), join(here, 'export.ts'), work, which], { stdio: 'inherit', cwd: root });
const png = join(work, `${which}.png`);
const ppu = which === 'gallery' ? 130 : 190;
execFileSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', join(here, 'render.py'), '--', join(work, `${which}.json`), png, String(ppu)], { stdio: ['ignore', 'ignore', 'inherit'] });

const frame = JSON.parse(readFileSync(`${png}.json`, 'utf8'));
const { tiles } = JSON.parse(readFileSync(join(work, `${which}.json`), 'utf8'));
const px = (t) => [(t.x - frame.left) * frame.ppu, (t.y - frame.top) * frame.ppu];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (s, x, y, size, color = '#ead4aa', weight = 400, anchor = 'middle') =>
  `<text x="${x}" y="${y}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${esc(s)}</text>`;

const k = frame.ppu / 190;
const HEAD = which === 'sheet' ? 90 : 10;
const PHONE = which === 'sheet' ? 270 : 0;
const W = frame.w;
const H = frame.h + HEAD + PHONE;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`;
for (const t of tiles) {
  const [x, y] = px(t);
  if (t.label) svg += text(t.label, t.label.length > 20 ? x - 70 * k : x, y + HEAD + 0.58 * frame.ppu + 18 * k, 22 * k, '#fee761', 700, t.label.length > 20 ? 'start' : 'middle');
  if (t.sub) svg += text(t.sub, x, y + HEAD + 0.58 * frame.ppu + 42 * k, 17 * k, '#c0cbdc');
}
if (which === 'sheet') {
  svg += text('PocketBarrel  blocky avatars, step 1 (not in the game yet)', 24, 40, 30, '#ffffff', 700, 'start');
  svg += text('Row 1: three proportions.  Row 2: B in six outfits.  Rows 3 and 4: B in the game’s own poses and moods.  Game camera angle; Blender light, not the game’s.', 24, 70, 19, '#c0cbdc', 400, 'start');
  for (const y of [2.55 - 1.95, 5.1 - 1.95, 7.65 - 1.95]) {
    const py = (y - frame.top) * frame.ppu + HEAD;
    svg += `<rect x="20" y="${py}" width="${W - 40}" height="2" fill="#5a6988" opacity="0.6"/>`;
  }
  svg += text('About phone size (a floor cell is 80 px wide, the figure about 80 px tall):', 24, frame.h + HEAD + 40, 21, '#ffffff', 700, 'start');
}
svg += '</svg>';

const layers = [{ input: await sharp(png).png().toBuffer(), left: 0, top: HEAD }, { input: Buffer.from(svg), left: 0, top: 0 }];
if (PHONE) {
  // The six outfits again at the size a phone shows them (CSS px), then blown up 2x with no smoothing beside it.
  const cut = [];
  for (const t of tiles.filter((t) => t.y === 2.55)) {
    const [x, y] = px(t);
    const box = { left: Math.round(x - 0.72 * frame.ppu), top: Math.round(y - 1.85 * frame.ppu), width: Math.round(1.44 * frame.ppu), height: Math.round(2.25 * frame.ppu) };
    // 80 px per floor diamond (1.41 units) = 57 px per unit.
    cut.push(await sharp(png).extract(box).resize({ width: Math.round(1.44 * 57) }).png().toBuffer());
  }
  const cw = Math.round(1.44 * 57);
  cut.forEach((input, i) => layers.push({ input, left: 24 + i * (cw + 4), top: frame.h + HEAD + 80 }));
}
const file = join(out, which === 'sheet' ? 'sheet.png' : 'gallery.png');
await sharp({ create: { width: W, height: H, channels: 4, background: '#3e2731' } }).composite(layers).png().toFile(file);
console.log(file, W, H);
