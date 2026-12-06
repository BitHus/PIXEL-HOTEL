// ICON AUDIT: before / after sheet of bag icons, on the slot colour (dark) and on the cream card.
// Usage: node e2e/tools/icon-before-after.mjs --name=<sheet name> --ids=a,b,c [--old=<dir>] [--cols=6]
//   old picture: <old dir>/<id>.png (default art-src/ui-icons/old/charms-r1/sprites/icons); missing = 'CODE' (it was a code shape)
//   new picture: client/src/assets/sprites/icons/<id>.png
//   each cell: old x3 | new x3 | new x1 (game size), the id under it. Out: docs/art-sheets/icon-audit/<name>-{dark,cream}.png
// Needs ImageMagick 7 (magick) on the PATH.
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const arg = (k, d = '') => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const name = arg('name', 'sheet');
const ids = arg('ids').split(',').filter(Boolean);
const oldDir = arg('old', 'art-src/ui-icons/old/charms-r1/sprites/icons');
const newDir = arg('new', 'client/src/assets/sprites/icons');
const cols = arg('cols', '6');
if (!ids.length) throw new Error('--ids=a,b,c needed');
const OUT = 'docs/art-sheets/icon-audit';
fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iconba-'));
const m = (...a) => execFileSync('magick', a, { stdio: 'pipe' });

for (const [bg, tag] of [['#1c1b2e', 'dark'], ['#ead4aa', 'cream']]) {
  const fg = tag === 'dark' ? '#c0cbdc' : '#3e2731';
  const tiles = [];
  for (const id of ids) {
    const o = path.join(oldDir, `${id}.png`);
    const n = path.join(newDir, `${id}.png`);
    const t = path.join(tmp, `${tag}-${id}.png`);
    const oldTile = fs.existsSync(o)
      ? ['(', o, '-filter', 'point', '-resize', '96x96', '-background', bg, '-gravity', 'center', '-extent', '100x100', ')']
      : ['(', '-size', '100x100', `xc:${bg}`, '-fill', '#e43b44', '-gravity', 'center', '-pointsize', '18', '-annotate', '0', 'CODE', ')'];
    m(...oldTile,
      '(', n, '-filter', 'point', '-resize', '96x96', '-background', bg, '-gravity', 'center', '-extent', '100x100', ')',
      '(', n, '-background', bg, '-gravity', 'center', '-extent', '40x100', ')',
      '-background', bg, '+append', t);
    tiles.push('-label', id, t);
  }
  m('montage', ...tiles, '-background', bg, '-fill', fg, '-pointsize', '13', '-tile', `${cols}x`, '-geometry', '+10+8', path.join(OUT, `${name}-${tag}.png`));
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${OUT}/${name}-{dark,cream}.png (${ids.length} icons: old x3 | new x3 | new x1)`);
