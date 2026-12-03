// DRINKS R9 (artist, 2 Dec): PixelLab drinks (style anchor = the stave tankard A_stave.png, couch ref crop), root ale = B_glass cleaned in
// Aseprite (root_ale.png). Installs the 10 fresh icons and the 30 aged/vintage/reserve variants (a SMALL 7 x 7 wax seal, bottom-left;
// the R7 seal was 9 px and cluttered). Olds -> art-src/ui-icons/old/r9-drinks. Run: node art-src/shop/beer/build.mjs [--live]
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
const HERE = 'art-src/shop/beer';
const LIVE = 'client/src/assets/sprites/icons';
const OLD = 'art-src/ui-icons/old/r9-drinks';
const IDS = ['root_ale', 'carrot_cider', 'pumpkin_stout', 'glowcap_tonic', 'sweetmead', 'nettle_wine', 'briar_beer', 'frost_cider', 'ember_stout', 'moonmilk_porter'];
const src = (id) => path.join(HERE, id === 'root_ale' ? 'root_ale.png' : `g_${id}.png`);
// 7 x 7 seal: o = outline, w = wax, h = wax highlight, s = mark.
const SEAL = ['..ooo..', '.ohhwo.', 'ohwswwo', 'owssswo', 'owwswwo', '.owwwo.', '..ooo..'];
const TIERS = {
  aged: { o: '#733e39', w: '#ead4aa', h: '#ffffff', s: '#feae34' },
  vintage: { o: '#3e2731', w: '#a22633', h: '#e43b44', s: '#ead4aa' },
  reserve: { o: '#262b44', w: '#68386c', h: '#b55088', s: '#feae34' },
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const live = process.argv.includes('--live');
const outDir = live ? LIVE : path.join(HERE, 'out');
fs.mkdirSync(outDir, { recursive: true });
if (live) fs.mkdirSync(OLD, { recursive: true });
const write = (name, png) => {
  const dest = path.join(outDir, `${name}.png`);
  if (live && fs.existsSync(dest) && !fs.existsSync(path.join(OLD, `${name}.png`))) fs.copyFileSync(dest, path.join(OLD, `${name}.png`));
  fs.writeFileSync(dest, PNG.sync.write(png));
};
for (const id of IDS) {
  const base = PNG.sync.read(fs.readFileSync(src(id)));
  write(id, base);
  for (const [tier, c] of Object.entries(TIERS)) {
    const p = PNG.sync.read(fs.readFileSync(src(id)));
    SEAL.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const i = ((25 + y) * 32 + x) * 4;
      const [r, g, b] = hex(c[ch]);
      p.data[i] = r; p.data[i + 1] = g; p.data[i + 2] = b; p.data[i + 3] = 255;
    }));
    write(`${id}_${tier}`, p);
  }
}
console.log(`wrote ${IDS.length * 4} icons to ${outDir}`);
