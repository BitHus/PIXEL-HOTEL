// Before/after sheet of round 5: node art-src/ui-icons/r5sheet.mjs  -> docs/art-sheets/ui-icons-r5.png
// Rows of OLD | NEW pairs at 4x (olds: art-src/ui-icons/old/r5, items: the 3D code shape in r5/codeshapes), then phone HUD crops before / after.
import fs from 'fs';
import { PNG } from 'pngjs';
const UI = ['lantern', 'journal', 'pickaxe', 'build', 'hammer', 'sword', 'axe', 'rod', 'quest'];
const NEW = ['glass', 'board'];
const ITEMS = ['potato', 'turnip', 'onion', 'cloth', 'turnip_seed', 'potato_seed', 'carrot_seed', 'pumpkin_seed', 'beet_seed', 'leek_seed', 'onion_seed', 'pepper_seed', 'berry_seed', 'brown_cap_seed', 'sunmelon_seed', 'honey_root_seed', 'glowcap_spore'];
const pairs = [...UI.map((n) => [`art-src/ui-icons/old/r5/${n}.png`, `art-src/ui-icons/r5/${n}.png`]), ...NEW.map((n) => [null, `art-src/ui-icons/r5/${n}.png`]),
  ...ITEMS.map((n) => [`art-src/ui-icons/r5/codeshapes/${n}.png`, `art-src/ui-icons/r5/${n}.png`])];
const K = 4, CELL = 32 * K + 8, PAIRW = CELL * 2 + 16, COLS = 6;
const rows = Math.ceil(pairs.length / COLS);
const shots = ['before-full', 'after-full', 'before-menu', 'after-menu'].map((n) => PNG.sync.read(fs.readFileSync(`art-src/ui-icons/r5/shots/${n}.png`)));
const SW = 390; // shots are 780 px wide (DPR 2), shown at half size
const W = Math.max(PAIRW * COLS, SW * 4 + 40), topH = rows * (CELL + 8) + 8, H = topH + 844 + 16;
const img = new PNG({ width: W, height: H });
for (let i = 0; i < img.data.length; i += 4) img.data.set([0x26, 0x2b, 0x44, 255], i);
const blit = (p, ox, oy, k, bg) => {
  if (bg) for (let y = 0; y < 32 * k + 8; y++) for (let x = 0; x < 32 * k + 8; x++) img.data.set(bg, ((oy + y - 4) * W + ox + x - 4) * 4);
  for (let y = 0; y < p.height * k; y++) for (let x = 0; x < p.width * k; x++) {
    const o = (Math.floor(y / k) * p.width + Math.floor(x / k)) * 4; if (p.data[o + 3] < 128) continue;
    img.data.set([p.data[o], p.data[o + 1], p.data[o + 2], 255], ((oy + y) * W + ox + x) * 4);
  }
};
pairs.forEach(([a, b], i) => {
  const ox = (i % COLS) * PAIRW + 8, oy = Math.floor(i / COLS) * (CELL + 8) + 8;
  if (a && fs.existsSync(a)) blit(PNG.sync.read(fs.readFileSync(a)), ox + 4, oy + 4, K, [0x5a, 0x40, 0x38, 255]);
  blit(PNG.sync.read(fs.readFileSync(b)), ox + CELL + 4, oy + 4, K, [0x73, 0x3e, 0x39, 255]);
});
shots.forEach((p, i) => { // half size (every other pixel)
  const ox = i * (SW + 10) + 8, oy = topH;
  for (let y = 0; y < 844; y++) for (let x = 0; x < SW; x++) { const o = ((y * 2) * p.width + x * 2) * 4; img.data.set([p.data[o], p.data[o + 1], p.data[o + 2], 255], ((oy + y) * W + ox + x) * 4); }
});
fs.writeFileSync('docs/art-sheets/ui-icons-r5.png', PNG.sync.write(img));
console.log('docs/art-sheets/ui-icons-r5.png', W, 'x', H);
