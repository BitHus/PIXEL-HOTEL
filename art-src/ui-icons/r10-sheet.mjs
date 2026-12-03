// MATERIAL ICON FAMILY R10 sheets (docs/art-sheets/icons-r10-*.png): before (git HEAD) / after at 32 px x4, the set with its neighbours
// at 32 px x4 on ink #181425 and plum #68386c, and a 1x row. Usage: node art-src/ui-icons/r10-sheet.mjs [beforeRef=HEAD]
import fs from 'fs';
import { execSync } from 'child_process';
import sharp from 'sharp';

const REF = process.argv[2] ?? 'HEAD';
const ICONS = 'client/src/assets/sprites/icons';
const S = 4; // x4
const CELL = 32 * S + 24;
const INK = '#181425';
const PLUM = '#68386c';
const BG = '#262b44';

const before = (rel) => {
  try {
    return execSync(`git show ${REF}:${rel}`, { maxBuffer: 1 << 24 });
  } catch {
    return null;
  }
};
const big = (buf, s = S) => sharp(buf).resize(32 * s, 32 * s, { kernel: 'nearest' }).png().toBuffer();
const text = (w, h, t, size = 22, fill = '#ead4aa') =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="8" y="${h - 10}" font-family="Arial" font-size="${size}" fill="${fill}">${t}</text></svg>`);

async function sheet(out, title, ids, neighbours, src = (id) => `${ICONS}/${id}.png`) {
  const all = [...ids, ...neighbours];
  const W = Math.max(ids.length * 2, all.length) * CELL + 16;
  const rows = [];
  let y = 0;
  const comps = [];
  const band = (h, color) => {
    comps.push({ input: { create: { width: W, height: h, channels: 4, background: color } }, left: 0, top: y });
  };
  comps.push({ input: text(W, 40, title), left: 0, top: y });
  y += 44;
  // before / after pairs on ink
  band(CELL + 8, INK);
  for (const [i, id] of ids.entries()) {
    const b = before(src(id));
    if (b) comps.push({ input: await big(b), left: 16 + i * 2 * CELL, top: y + 12 });
    comps.push({ input: await big(fs.readFileSync(src(id))), left: 16 + (i * 2 + 1) * CELL - 12, top: y + 12 });
  }
  y += CELL + 16;
  comps.push({ input: text(W, 32, 'row 1: before (left) / after (right), 32 px x4 on ink. rows 2-3: the set + neighbours on ink and plum. row 4: 1x', 16), left: 0, top: y });
  y += 36;
  for (const bg of [INK, PLUM]) {
    band(CELL + 8, bg);
    for (const [i, id] of all.entries()) comps.push({ input: await big(fs.readFileSync(src(id))), left: 16 + i * CELL, top: y + 12 });
    y += CELL + 16;
  }
  band(56, INK);
  for (const [i, id] of all.entries()) comps.push({ input: fs.readFileSync(src(id)), left: 16 + i * 40, top: y + 12 });
  y += 64;
  rows.push(y);
  await sharp({ create: { width: W, height: y, channels: 4, background: BG } }).composite(comps).png().toFile(out);
  console.log('wrote', out);
}

const MATERIALS = ['wood', 'cloth', 'gold_nugget', 'throne_piece', 'slime_crown', 'copper_ore', 'iron_ore', 'mithril_ore', 'coal'];
const NEIGH = ['copper_bar', 'iron_bar', 'mithril_bar', 'gold_ingot', 'gem', 'copper_pickaxe', 'bucket', 'root_ale', 'planks', 'stone', 'brick', 'glass'];
await sheet('docs/art-sheets/icons-r10-materials.png', 'MATERIAL ICON FAMILY R10 (baked charms, fx/materialCharms3d.ts)', MATERIALS, NEIGH);
const FURN = ['chair', 'sofa', 'table', 'bench', 'desk', 'bed', 'crate', 'plank_stool', 'plank_bench', 'plank_table', 'bar', 'lamp'];
await sheet('docs/art-sheets/icons-r10-furniture.png', 'R10 FURNITURE ICONS: 3/4 bakes of the world models (models.ts)', FURN, ['wood', 'cloth', 'root_ale', 'planks', 'barrel', 'bar_stool']);
