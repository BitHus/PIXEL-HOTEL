// R11b before/after sheet (artist 3 Dec): BEFORE = the R11 PNG (art-src/ui-icons/old/r11b) or the code shape (render/iconPixels.ts),
// AFTER = the live PNG; 3x on the dark slot colour. npx tsx art-src/ui-icons/r11b-sheet.ts  -> docs/art-sheets/icons-r11b.png
import fs from 'fs';
import { PNG } from 'pngjs';
import { iconGroups } from '../../shared/src/itemIcons.ts';
import { iconPixels } from '../../client/src/render/iconPixels.ts';

const IT = 'client/src/assets/sprites/icons', OLD = 'art-src/ui-icons/old/r11b';
const seeds = (JSON.parse(fs.readFileSync('art-src/ui-icons/r11-seeds.json', 'utf8')) as { id: string }[]).map((s) => s.id);
const IDS = ['call_bell', 'renown_swing_sign', 't_shirt', 'hoodie', 'mudfin', 'doublet', 'wine_rack', 'claw_cabinet', 'key', 'iron_ore', 'bone_dust',
  'glass_bottle', 'gem', 'midwinter_ticket', 'red_dye', 'orange_dye', 'yellow_dye', 'green_dye', 'blue_dye', 'purple_dye', 'white_dye', 'black_dye', ...seeds];
const icons = new Map(Object.values(iconGroups()).flat().map((g) => [g.id, g.icon]));
const K = 3, CELL = 32 * K, PAIR = CELL * 2 + 4, GAP = 10, COLS = 8;
const rows = Math.ceil(IDS.length / COLS);
const W = COLS * (PAIR + GAP) + GAP, H = rows * (CELL + GAP) + GAP;
const img = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) img.data.set([0x5a, 0x40, 0x38, 255], i * 4);
const rgba = (file: string) => { const p = PNG.sync.read(fs.readFileSync(file)); return (x: number, y: number) => { const o = (y * 32 + x) * 4; return p.data[o + 3]! > 127 ? [p.data[o]!, p.data[o + 1]!, p.data[o + 2]!] : null; }; };
const code = (id: string) => { const px = iconPixels(icons.get(id)!); return (x: number, y: number) => { const h = px[y * 32 + x]; return h ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : null; }; };
const draw = (get: (x: number, y: number) => number[] | null, ox: number, oy: number) => {
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const c = get((x / K) | 0, (y / K) | 0) ?? [0x2a, 0x24, 0x34]; // slot rgba(24,20,37,.72) over the panel
    img.data.set([c[0]!, c[1]!, c[2]!, 255], ((oy + y) * W + ox + x) * 4);
  }
};
IDS.forEach((id, n) => {
  const ox = GAP + (n % COLS) * (PAIR + GAP), oy = GAP + Math.floor(n / COLS) * (CELL + GAP);
  draw(fs.existsSync(`${OLD}/${id}.png`) ? rgba(`${OLD}/${id}.png`) : code(id), ox, oy);
  draw(rgba(`${IT}/${id}.png`), ox + CELL + 4, oy);
});
fs.writeFileSync('docs/art-sheets/icons-r11b.png', PNG.sync.write(img));
console.log('docs/art-sheets/icons-r11b.png', W, 'x', H, IDS.length, 'pairs');
