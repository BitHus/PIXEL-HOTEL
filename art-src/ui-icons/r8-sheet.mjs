// R8 before/after sheet: every icon the outline pass changed (art-src/ui-icons/old/r8 vs live). node art-src/ui-icons/r8-sheet.mjs <tmpdir>
import { execFileSync } from 'child_process';
import fs from 'fs';
const T = process.argv[2];
fs.mkdirSync(T, { recursive: true });
const pairs = [];
for (const [sub, live] of [['ui', 'client/src/assets/ui/icons'], ['items', 'client/src/assets/sprites/icons']]) {
  for (const f of fs.readdirSync(`art-src/ui-icons/old/r8/${sub}`)) {
    const out = `${T}/${sub}_${f}`;
    execFileSync('magick', ['(', `art-src/ui-icons/old/r8/${sub}/${f}`, `${live}/${f}`, '-background', '#262b44', '-gravity', 'center', '-extent', '32x32', '+append', ')',
      '(', `art-src/ui-icons/old/r8/${sub}/${f}`, `${live}/${f}`, '-background', '#4f8a3c', '-gravity', 'center', '-extent', '32x32', '+append', ')', '-append',
      '-filter', 'point', '-resize', '200%', '-background', '#181425', '-gravity', 'south', '-splice', '0x12', '-fill', '#c0cbdc', '-pointsize', '10', '-annotate', '+0+0', f.replace('.png', ''), out]);
    pairs.push(out);
  }
}
execFileSync('magick', ['montage', ...pairs, '-tile', '12x', '-geometry', '+4+4', '-background', '#181425', `${T}/m.png`]);
execFileSync('magick', [`${T}/m.png`, '-gravity', 'north', '-background', '#181425', '-splice', '0x28', '-fill', '#fee761', '-pointsize', '16', '-annotate', '+0+5', `R8 outline pass: BEFORE (2 px ink) | AFTER (1 px lit tone outline), on slot navy and grass; ${pairs.length} icons`, '+repage', 'docs/art-sheets/icons-r8-outline.png']);
console.log(pairs.length);
