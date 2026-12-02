// icon-sheet: renders every PNG in a folder into ONE labelled contact sheet (nearest-neighbour zoom, default 4x)
// for artists, and runs tools/check-palette.mjs on the icons: off-palette / semi-alpha icons get a red frame on
// the sheet and are listed in the console.
//
// Usage: node tools/icon-sheet.mjs <folder> [--out sheet.png] [--zoom 4] [--cols 8] [--no-check]
//   <folder>    folder with icon PNGs (not recursive), e.g. client/src/ui/icons
//   --out       output PNG (default tools/out/icon-sheet-<folder name>.png; tools/out is git-ignored)
//   --zoom      whole-number zoom (default 4)
//   --cols      icons per row (default 8)
//   --no-check  skip the palette check
// Exit 0 = sheet written and every icon on palette (or --no-check), 1 = some icon off palette, 2 = bad input.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (!args.length || args.includes('--help') || args.includes('-h')) {
  const src = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  console.log(src.slice(0, src.findIndex((l) => !l.startsWith('//'))).map((l) => l.slice(3)).join('\n'));
  process.exit(args.length ? 0 : 2);
}
const dir = path.resolve(args.find((a, i) => !a.startsWith('--') && !['--out', '--zoom', '--cols'].includes(args[i - 1])) ?? '');
if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { console.error(`icon-sheet: not a folder: ${dir}`); process.exit(2); }
const zoom = Math.max(1, Math.round(Number(opt('--zoom', '4'))));
const cols = Math.max(1, Math.round(Number(opt('--cols', '8'))));
const out = path.resolve(opt('--out', path.join(ROOT, 'tools/out', `icon-sheet-${path.basename(dir)}.png`)));
const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.png')).sort();
if (!files.length) { console.error(`icon-sheet: no PNGs in ${dir}`); process.exit(2); }

// Palette check: one source of truth (tools/check-palette.mjs, run from the repo root; it prints a line per bad icon).
const bad = new Set();
let checkText = 'palette check skipped';
if (!args.includes('--no-check')) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/check-palette.mjs'), ...files.map((f) => path.join(dir, f).replaceAll('\\', '/'))], { cwd: ROOT, encoding: 'utf8' });
  for (const line of r.stdout.split('\n')) { const m = line.match(/^(\S+) off-palette/); if (m) bad.add(m[1]); }
  checkText = r.stdout.trim();
}

const metas = await Promise.all(files.map((f) => sharp(path.join(dir, f)).metadata()));
const cellW = Math.max(...metas.map((m) => m.width)) * zoom + 16;
const iconH = Math.max(...metas.map((m) => m.height)) * zoom;
const cellH = iconH + 16 + 18; // icon, padding, label line
const rows = Math.ceil(files.length / cols);
const W = cols * cellW, H = rows * cellH;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const maxChars = Math.max(6, Math.floor(cellW / 7));

const layers = [];
let svg = '';
for (let i = 0; i < files.length; i++) {
  const f = files[i], m = metas[i];
  const cx = (i % cols) * cellW, cy = Math.floor(i / cols) * cellH;
  const left = cx + Math.round((cellW - m.width * zoom) / 2), top = cy + 8 + (iconH - m.height * zoom);
  layers.push({ input: await sharp(path.join(dir, f)).resize(m.width * zoom, m.height * zoom, { kernel: 'nearest' }).png().toBuffer(), left, top });
  // Cell frame: red = failed the palette check, else a faint line.
  svg += `<rect x="${cx + 1}" y="${cy + 1}" width="${cellW - 2}" height="${cellH - 2}" fill="none" stroke="${bad.has(f) ? '#e43b44' : '#3a3440'}" stroke-width="${bad.has(f) ? 2 : 1}"/>`;
  const label = f.replace(/\.png$/i, '');
  svg += `<text x="${cx + cellW / 2}" y="${cy + cellH - 6}" font-family="monospace" font-size="11" fill="${bad.has(f) ? '#ff9c9c' : '#e8e0d0'}" text-anchor="middle">${esc(label.length > maxChars ? label.slice(0, maxChars - 1) + '~' : label)}</text>`;
}
layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg}</svg>`), left: 0, top: 0 });

fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 38, g: 34, b: 44, alpha: 1 } } }).composite(layers).png().toFile(out);
console.log(`icon-sheet: ${files.length} icons, ${zoom}x, ${cols} per row -> ${out}`);
console.log(checkText);
process.exit(bad.size ? 1 : 0);
