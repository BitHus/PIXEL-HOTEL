// R8 OUTLINE PASS on the LIVE icons (owner 2 Dec: no big black outlines; docs/RESEARCH-ICON-STYLE.md).
// node art-src/ui-icons/r8-outline.mjs [--live]   (repo root)
// Applies outline.mjs 'lit' to every HUD icon (client/src/assets/ui/icons) and every family item PNG the 3D game shows
// (three/core/familyIcons.ts list + gems, gold). Olds go to art-src/ui-icons/old/r8/ (ui/, items/) once, never overwritten.
// Re-runnable: it always starts from the backup in old/r8 when there is one. R7 drinks/dishes are skipped (r7-drinks.mjs paints them lit). Without --live it only counts what would change.
import fs from 'fs';
import { readPx, softenPx, writePx } from './outline.mjs';

const live = process.argv.includes('--live');
const UI = 'client/src/assets/ui/icons', IT = 'client/src/assets/sprites/icons';
const src = fs.readFileSync('client/src/three/core/familyIcons.ts', 'utf8');
const list = src.slice(src.indexOf('FAMILY_ITEM_ICONS'), src.indexOf('];'));
const R7 = new Set(fs.readdirSync('art-src/ui-icons/r7').filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)));
const items = [...new Set([...list.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]).concat(['gems', 'gold']))];
const jobs = [
  ...fs.readdirSync(UI).filter((f) => f.endsWith('.png')).map((f) => [`${UI}/${f}`, `art-src/ui-icons/old/r8/ui/${f}`]),
  ...items.filter((id) => !R7.has(id) && fs.existsSync(`${IT}/${id}.png`)).map((id) => [`${IT}/${id}.png`, `art-src/ui-icons/old/r8/items/${id}.png`]),
];
let changed = 0;
for (const [file, old] of jobs) {
  const im = readPx(fs.existsSync(old) ? old : file); // always from the pre-R8 original, so a rule change re-runs cleanly
  const px = softenPx(im.px, im.w, im.h, 'lit');
  const now = readPx(file).px;
  if (px.every((c, i) => c === now[i])) continue;
  changed++;
  if (!live) continue;
  fs.mkdirSync(old.slice(0, old.lastIndexOf('/')), { recursive: true });
  if (!fs.existsSync(old)) fs.copyFileSync(file, old);
  writePx(file, { ...im, px });
}
console.log(`${live ? 'live' : 'dry'}: ${jobs.length} icons, ${changed} changed`);
