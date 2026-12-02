// Dump the CODE-SHAPE item icons (what the 3D bag/hotbar draws for items without a family PNG) for a list of ids.
// npx tsx art-src/ui-icons/r5-codeshapes.ts <outDir> id1 id2 ...   (no ids = every material id; prints id group shape)
import { writeFileSync, mkdirSync } from 'node:fs';
import { PNG } from 'pngjs';
import { iconGroups } from '@pixel-hotel/shared';
import { ICON_SIZE, iconPixels } from '../../client/src/render/iconPixels.ts';
const [out = 'art-src/ui-icons/r5/codeshapes', ...ids] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const all = Object.entries(iconGroups()).flatMap(([g, l]) => l.map((e) => ({ ...e, g })));
for (const e of all) {
  if (ids.length && !ids.includes(e.id)) continue;
  if (!ids.length && (e.g === 'furniture' || e.g === 'clothing')) continue;
  const px = iconPixels(e.icon);
  const png = new PNG({ width: ICON_SIZE, height: ICON_SIZE });
  px.forEach((c, i) => { if (c) png.data.set([parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255], i * 4); });
  writeFileSync(`${out}/${e.id}.png`, PNG.sync.write(png));
  console.log(e.id, e.g, e.icon.shape);
}
