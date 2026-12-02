// R8 outline test sheet: 8 sample icons x 4 variants (outline.mjs) on slot / grass / wood. node art-src/ui-icons/outline-sheet.mjs <tmpdir>
import { execFileSync } from 'child_process';
import fs from 'fs';
import { soften } from './outline.mjs';
const T = process.argv[2];
fs.mkdirSync(T, { recursive: true });
const S = ['ui/icons/sword', 'ui/icons/hammer', 'ui/icons/pickaxe', 'ui/icons/bag', 'ui/icons/gem', 'ui/icons/lantern', 'sprites/icons/root_ale', 'sprites/icons/potato_stew'].map((s) => `client/src/assets/${s}.png`);
const V = ['ink2', 'ink1', 'tone', 'lit'];
const blocks = [];
for (const v of V) {
  S.forEach((f, i) => soften(f, `${T}/${v}_${i}.png`, v));
  const rows = ['#262b44', '#4f8a3c', '#b86f50'].map((bg, k) => {
    const r = `${T}/row_${v}_${k}.png`;
    execFileSync('magick', [...S.map((_, i) => `${T}/${v}_${i}.png`), '-background', bg, '-alpha', 'remove', '-filter', 'point', '-resize', '300%', '+append', r]);
    return r;
  });
  const b = `${T}/blk_${v}.png`;
  execFileSync('magick', [...rows, '-append', '-background', '#181425', '-gravity', 'west', '-splice', '110x0', '-fill', '#fee761', '-pointsize', '22', '-annotate', '+8+0', v, b]);
  blocks.push(b);
}
execFileSync('magick', [...blocks, '-background', '#181425', '-splice', '0x8', '-append', '-gravity', 'north', '-splice', '0x34', '-fill', 'white', '-pointsize', '16', '-annotate', '+0+8', 'R8 outline test: ink2 (today) / ink1 / tone (sel-out) / lit (sel-out, light top-left)', '+repage', 'docs/art-sheets/icon-outline-test-r8.png']);
console.log('sheet docs/art-sheets/icon-outline-test-r8.png');
