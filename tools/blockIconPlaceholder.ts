// D16: a PLACEHOLDER bag icon (client/src/assets/sprites/icons/<id>.png, 32 x 32) for a new block id, drawn from its data icon by the code
// icon painter (client/src/render/iconPixels.ts), for when the real baked cube (e2e/tools/block-icon-bake.mjs, needs a browser) is not
// made yet. Never overwrites a file unless --force. Usage: npx tsx tools/blockIconPlaceholder.ts <blockId> [...] [--force]
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { getMaterialType } from '../shared/src/materials.ts';
import { iconPixels } from '../client/src/render/iconPixels.ts';

const args = process.argv.slice(2);
const force = args.includes('--force');
const ids = args.filter((a) => !a.startsWith('--'));
const DIR = path.resolve(import.meta.dirname, '../client/src/assets/sprites/icons');

for (const id of ids) {
  const file = path.join(DIR, `${id}.png`);
  if (fs.existsSync(file) && !force) {
    console.log(`skip ${id} (exists)`);
    continue;
  }
  const px = iconPixels(getMaterialType(id as never).icon); // a block or (SPLICE TREE S1) a block seed
  const png = new PNG({ width: 32, height: 32 });
  px.forEach((hex, i) => {
    if (!hex) return;
    const v = parseInt(hex.replace('#', ''), 16);
    png.data[i * 4] = (v >> 16) & 255;
    png.data[i * 4 + 1] = (v >> 8) & 255;
    png.data[i * 4 + 2] = v & 255;
    png.data[i * 4 + 3] = 255;
  });
  fs.writeFileSync(file, PNG.sync.write(png));
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}
