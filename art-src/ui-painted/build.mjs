// Builds the painted UI art into client/src/assets/ui. Run: node art-src/ui-painted/build.mjs (OUT=<folder> also writes the comparison
// icons that are not shipped, into the folder given by OUT).
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CLOSE, ICONS } from './icons.mjs';
import { FRAME, FRAME_BOARD, FRAME_FISH, FRAME_GILT, FRAME_IRON, FRAME_JETTY, LANTERN, LEATHER, NIGHT, PLANKS } from './surfaces.mjs';
/** Shipped: the buttons that still had a small upscaled picture. The baked 3D charms (bag, settings ...) stay: they match the items. */
export const SHIPPED = ['chat', 'map', 'help', 'sort'];
const OUT = fileURLToPath(new URL('../../client/src/assets/ui/', import.meta.url));
const TRY = process.env.OUT;
mkdirSync(`${OUT}painted`, { recursive: true });
const png = (svg, file, size) => sharp(Buffer.from(svg), { density: 144 }).resize(size, size).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(file);
const webp = (svg, file, quality) => sharp(Buffer.from(svg)).webp({ quality, alphaQuality: 95 }).toFile(`${OUT}painted/${file}`);
for (const [name, svg] of Object.entries(ICONS)) {
  if (SHIPPED.includes(name)) await png(svg, `${OUT}icons/${name}.png`, 128);
  if (TRY) await png(svg, `${TRY}/${name}.png`, 128);
}
await png(CLOSE, `${OUT}close_x.png`, 96);
await webp(FRAME, 'frame_wood.webp', 92);
for (const [n, svg] of Object.entries({ jetty: FRAME_JETTY, iron: FRAME_IRON, board: FRAME_BOARD, gilt: FRAME_GILT, fish: FRAME_FISH })) await webp(svg, `frame_${n}.webp`, 90);
await webp(PLANKS, 'planks.webp', 78);
await webp(LEATHER, 'leather.webp', 60);
await webp(NIGHT, 'title_night.webp', 84);
await webp(LANTERN, 'lantern.webp', 92);
