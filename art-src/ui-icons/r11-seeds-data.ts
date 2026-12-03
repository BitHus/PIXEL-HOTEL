// R11 SEEDS data dump (artist 3 Dec): every seed/sapling item that has no family icon yet, with its category, rank and icon colours,
// for r11-seeds.mjs. Run from the repo root: npx tsx art-src/ui-icons/r11-seeds-data.ts  -> art-src/ui-icons/r11-seeds.json
import fs from 'fs';
import { iconGroups } from '../../shared/src/itemIcons.ts';
import { seedCategory } from '../../shared/src/seedCategory.ts';
import { MATERIAL_TYPES } from '../../shared/src/materials.ts';
import type { SeedId } from '../../shared/src/types.ts';

const fam = fs.readFileSync('client/src/three/core/familyIcons.ts', 'utf8');
const rank = new Map(MATERIAL_TYPES.map((m) => [m.id, m.rank]));
const out = iconGroups().seed.filter(({ id }) => !fam.includes(`'${id}'`)).map(({ id, icon }) => {
  let cat: string;
  try { cat = id.endsWith('_sapling') ? 'sapling' : seedCategory(id as SeedId); } catch { cat = 'material'; }
  return { id, cat, rank: rank.get(id as never) ?? 'common', colors: icon.colors };
});
fs.writeFileSync('art-src/ui-icons/r11-seeds.json', JSON.stringify(out, null, 1));
console.log(out.length, [...new Set(out.map((o) => o.cat))].join(' '), [...new Set(out.map((o) => o.rank))].join(' '));
