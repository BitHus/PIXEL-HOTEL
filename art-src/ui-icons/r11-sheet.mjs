// ICONS R11 sheets: before (git HEAD) | after (working tree) pairs at 3x on the bag well colour, labelled.
// Usage: node art-src/ui-icons/r11-sheet.mjs   -> docs/art-sheets/icons-r11-furniture-1..3.png + icons-r11-misc.png
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const A = 'client/src/assets';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r11-'));
const list = fs.readFileSync('client/src/three/fx/iconBakeList.ts', 'utf8').match(/FURNITURE_ICONS: readonly string\[\] = \[([\s\S]*?)\];/)[1];
const furn = [...list.matchAll(/'([a-z_0-9]+)'/g)].map((m) => `sprites/icons/${m[1]}.png`);
const misc = [
  ...['copper_ore', 'coal', 'copper_bar', 'iron_bar', 'mithril_bar', 'gold_ingot'].map((i) => `sprites/icons/${i}.png`),
  ...['nettle_wine', 'nettle_wine_aged', 'nettle_wine_vintage', 'nettle_wine_reserve', 'sweetmead_aged', 'sweetmead_vintage', 'pinewarm_cider', 'moonmilk_porter'].map((i) => `sprites/icons/${i}.png`),
  ...['brick', 'planks', 'frost_brick', 'plank_stairs', 'oak_stairs'].map((i) => `sprites/icons/${i}.png`),
  'ui/icons/where_table.png', 'ui/icons/where_bar.png', 'ui/icons/act_use.png', 'ui/icons/act_down.png', 'favicon/favicon-16.png',
];

function pair(rel, i) {
  const old = path.join(tmp, `o${i}.png`);
  let hasOld = true;
  try {
    fs.writeFileSync(old, execFileSync('git', ['show', `HEAD:${A}/${rel}`], { maxBuffer: 1 << 24 }));
  } catch {
    hasOld = false;
  }
  const S = rel.includes('favicon-16') ? 96 : 96;
  const cell = (src) => (src ? ['(', src, '-background', 'none', '-gravity', 'center', '-filter', 'point', '-resize', `${S}x${S}`, '-extent', `${S}x${S}`, ')'] : ['(', '-size', `${S}x${S}`, 'xc:none', ')']);
  const out = path.join(tmp, `p${i}.png`);
  execFileSync('magick', [...cell(hasOld ? old : null), ...cell(path.join(A, rel)), '+append', '-background', '#3e2731', '-alpha', 'remove', '-alpha', 'off', out]);
  return out;
}

function sheet(rels, dest) {
  const args = [];
  rels.forEach((r, i) => args.push('-label', path.basename(r, '.png'), pair(r, `${path.basename(dest)}${i}`)));
  fs.mkdirSync('docs/art-sheets', { recursive: true });
  execFileSync('magick', ['montage', ...args, '-tile', '7x', '-geometry', '+3+3', '-background', '#262b44', '-fill', 'white', '-pointsize', '12', dest]);
  console.log(dest);
}

for (let k = 0; k * 49 < furn.length; k++) sheet(furn.slice(k * 49, (k + 1) * 49), `docs/art-sheets/icons-r11-furniture-${k + 1}.png`);
sheet(misc, 'docs/art-sheets/icons-r11-misc.png');
fs.rmSync(tmp, { recursive: true, force: true });
