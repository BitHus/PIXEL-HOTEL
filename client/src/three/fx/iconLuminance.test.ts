// ICON AUDIT 4 DEC LUMINANCE GATE (ART-ONE-WORLD-LOOK D6: a baked charm has no outline, so its own values must lift it off the well).
// Every baked bag icon (sprites/icons, the bake list) is measured on the two wells it is shown on:
//   DARK  = the bag / hotbar slot #1c1b2e: the icon's MEAN luminance against the slot, contrast >= 1.5 : 1;
//   CREAM = the Book / catalog card #ead4aa: the icon's DARKEST QUARTER (its shade side and edges) against the card, >= 1.5 : 1.
// The known misses are listed (they can only shrink: a listed icon that passes must leave the list). Cream misses are mostly a card
// problem (pale charms: bone, diamond, white glass): the UI puts them in a dark well (audit redo row 7), not a baked outline.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import skills from '../../../../shared/data/skills.json';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { bakeList } from './iconBakeList.ts';

const ASSETS = path.resolve(import.meta.dirname, '../../assets');
const nodeBranch = Object.fromEntries((skills as { nodes: { icon: string; branch: string }[] }).nodes.map((n) => [n.icon, n.branch]));
// the bake list's bag icons plus the BLOCK ICONS R13 cubes (e2e/tools/block-icon-bake.mjs)
const items = [...bakeList(nodeBranch).filter((b) => b.out.startsWith('sprites/icons/')), ...BLOCK_TYPES.map((b) => ({ out: `sprites/icons/${b.id}.png` }))];

const lin = (c: number): number => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = (r: number, g: number, b: number): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const DARK = lum(0x1c, 0x1b, 0x2e);
const CREAM = lum(0xea, 0xd4, 0xaa);
const MIN_CONTRAST = 1.5;

/** Dark slot misses. ICON AUDIT R5 (7 Dec): empty: the dark seed pods (cinder block, obsidian, rich soil, rune stone) got a light rim
 *  (fx/seedPodCharms3d.ts darkBlock). */
// SPLICE TREE S4: the bog oak post is the bog oak block's own dark wood as a slim pillar (1.48: the artist may give it a light rim)
const KNOWN_DARK: string[] = ['bog_oak_post'];
/** Pale charms whose darkest quarter is still near the cream card (see the header). */
// SPLICE TREE S1: marble_bricks and polished_marble are white marble like 'marble' (same reason, the white stone itself).
const KNOWN_CREAM = ['claw_sticker_star', 'crown_shard', 'echo_fang', 'fruit_glaze_sunmelon', 'marble', 'marble_bricks', 'polished_marble', 'glazed_marble', 'carved_marble', 'moon_membrane', 'thatch', 'thatch_rug',
  // SPLICE TREE S3: painted porcelain is white glazed tile with a coloured flower (white like marble)
  'red_porcelain', 'yellow_porcelain', 'blue_porcelain', 'orange_porcelain', 'green_porcelain',
  // SPLICE TREE S4: the marble and thatch shapes wear the marble and thatch look (same reason as their material)
  'marble_stairs', 'marble_slab', 'marble_post', 'thatch_stairs', 'thatch_slab',
  // SPLICE TREE S5: rime is white hoarfrost, rimed and gilded marble stay white marble (same reason as marble)
  'rime', 'rimed_marble', 'gilded_marble'];

function measure(file: string): { dark: number; cream: number } {
  const png = PNG.sync.read(fs.readFileSync(file));
  const ls: number[] = [];
  for (let i = 0; i < png.data.length; i += 4) if ((png.data[i + 3] ?? 0) >= 200) ls.push(lum(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!));
  ls.sort((a, b) => a - b);
  const mean = ls.reduce((a, b) => a + b, 0) / ls.length;
  return { dark: ratio(mean, DARK), cream: ratio(ls[Math.floor(0.25 * (ls.length - 1))]!, CREAM) };
}

describe('baked icon luminance on the slot and on the card', () => {
  const rows = items.map((b) => ({ id: b.out.slice('sprites/icons/'.length, -'.png'.length), ...measure(path.join(ASSETS, b.out)) }));
  it(`every baked bag icon stands >= ${MIN_CONTRAST}:1 off the dark slot (mean) unless listed`, () => {
    const miss = rows.filter((r) => r.dark < MIN_CONTRAST && !KNOWN_DARK.includes(r.id)).map((r) => `${r.id} ${r.dark.toFixed(2)}`);
    expect(miss).toEqual([]);
  });
  it(`every baked bag icon's shade side stands >= ${MIN_CONTRAST}:1 off the cream card unless listed`, () => {
    const miss = rows.filter((r) => r.cream < MIN_CONTRAST && !KNOWN_CREAM.includes(r.id)).map((r) => `${r.id} ${r.cream.toFixed(2)}`);
    expect(miss).toEqual([]);
  });
  it('the known lists only shrink: a listed icon that passes now leaves the list', () => {
    const fixedDark = KNOWN_DARK.filter((id) => (rows.find((r) => r.id === id)?.dark ?? 0) >= MIN_CONTRAST);
    const fixedCream = KNOWN_CREAM.filter((id) => (rows.find((r) => r.id === id)?.cream ?? 0) >= MIN_CONTRAST);
    expect([...fixedDark, ...fixedCream]).toEqual([]);
  });
});
