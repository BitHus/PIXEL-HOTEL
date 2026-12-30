// THE BIG CELLAR'S PICTURE for the game: the PNG of build_cellar.py as a webp.  node art-src/blender/cellar-webp.mjs <cellar.png> [quality 86]
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const [, , from, q = '86'] = process.argv;
const out = fileURLToPath(new URL('../../client/src/assets/models/cellar.webp', import.meta.url));
const { size, width } = await sharp(from).removeAlpha().webp({ quality: Number(q), smartSubsample: true, effort: 6 }).toFile(out);
console.log(`${width} px, ${size} bytes`);
