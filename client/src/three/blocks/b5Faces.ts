// B5 (22 Dec, artist; vault 03 Ontwerp/Blokken uiterlijk, chapters 3 and 5): the faces of the three blocks that are a small MODEL in rooms
// (gemShapes.ts: 'bell' call bell, 'cushion' spring cushion, 'bollard' rope post). Each face is still a good cube picture (the land and a
// block with something on top draw the cube), and the model takes its flat colours from fixed texels of the SIDE face: TOY_TEXELS below.
// B4 rides along: 'scallop' (shell tile) is one big fan. Palette names only (kit.hex), whole texels, lines of 2 texels, no noise.
import { hex } from '../kit.ts';
import type { BlockLook } from './blockLooks.ts';

type G = CanvasRenderingContext2D;
const S = 32;

/** The patterns drawn here (blockIconBake.ts: no help lines, no rarity stripe: the model is the feature). */
export const B5_PATTERNS: ReadonlySet<string> = new Set(['bell', 'cushion', 'hawser']);

/** The texels of the SIDE face the models take their colours from (x, y on the 32 face, y down); all part of the picture. */
export const TOY_TEXELS = {
  // call bell: the brass bell (lit flank, body, shaded flank, dark lip) on its wooden foot
  bell: { lit: [11, 12], brass: [15, 12], shade: [21, 12], lip: [15, 22], wood: [3, 28], edge: [3, 26], foot: [3, 30], knob: [15, 3] },
  // spring cushion: the red pillow (lit top band, body, seam), its gold button and tassels, the wooden spring box
  cushion: { lit: [8, 2], red: [16, 7], seam: [16, 16], gold: [15, 11], wood: [3, 21], foot: [3, 30], coil: [5, 25] },
  // rope post: the post (lit board, board, seam), the rope (two tones of the twist)
  bollard: { lit: [4, 2], wood: [14, 2], seam: [10, 2], rope: [1, 9], twist: [3, 9], head: [14, 30] },
} as const;

function rect(g: G, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}
function disc(g: G, cx: number, cy: number, r: number, c: string): void {
  g.fillStyle = c;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (Math.hypot(x - cx, y - cy) < r) g.fillRect(x, y, 1, 1);
}

/** Draws a B5 face; false = not one of these patterns (the caller goes on). The base colour is already filled in. */
export function drawB5Face(g: G, look: BlockLook, top: boolean): boolean {
  switch (look.pattern) {
    case 'bell': {
      const [oak, walnut, tan, gold, butter, orange, rust] = [hex('oak'), hex('walnut'), hex('tan'), hex('gold'), hex('butter'), hex('orange'), hex('rust')];
      if (top) {
        // seen from above: the round brass dome on the dark foot, one lit crescent, the knob
        rect(g, 0, 0, S, S, walnut);
        rect(g, 2, 2, S - 4, S - 4, oak);
        disc(g, 15.5, 15.5, 12, rust);
        disc(g, 15.5, 15.5, 10.5, gold);
        disc(g, 13, 13, 6, butter);
        disc(g, 14.5, 14.5, 5.2, gold);
        rect(g, 14, 14, 4, 4, orange);
        rect(g, 14, 14, 2, 2, butter);
        return true;
      }
      // ONE big brass bell on a wooden block: knob, dome, flared lip, a lit left flank and a shaded right one, a foot band
      rect(g, 0, 0, S, S, oak);
      rect(g, 14, 2, 4, 3, gold);
      rect(g, 11, 5, 10, 3, gold);
      rect(g, 9, 8, 14, 10, gold);
      rect(g, 7, 18, 18, 3, gold);
      rect(g, 5, 21, 22, 2, rust); // the lip
      rect(g, 10, 9, 2, 9, butter);
      rect(g, 12, 6, 2, 2, butter);
      rect(g, 8, 18, 2, 2, butter);
      rect(g, 20, 8, 3, 10, orange);
      rect(g, 22, 18, 3, 3, orange);
      rect(g, 15, 23, 2, 2, walnut); // the clapper
      rect(g, 0, 26, S, 1, tan);
      rect(g, 0, 27, S, 5, walnut);
      rect(g, 0, 31, S, 1, hex('outline'));
      return true;
    }
    case 'cushion': {
      const [crimson, rose, red, gold, butter, oak, walnut, tan] = [hex('crimson'), hex('rose'), hex('red'), hex('gold'), hex('butter'), hex('oak'), hex('walnut'), hex('tan')];
      const deep = hex('outline');
      if (top) {
        // the pillow from above: four soft folds running to ONE gold button, a lit corner, a tassel in each corner
        rect(g, 0, 0, S, S, crimson);
        rect(g, 3, 3, 11, 2, rose);
        rect(g, 3, 5, 2, 8, rose);
        for (let i = 3; i < 13; i++) for (const [x, y] of [[i, i], [S - 1 - i, i], [i, S - 1 - i], [S - 1 - i, S - 1 - i]] as const) rect(g, x, y, 2, 1, deep);
        disc(g, 15.5, 15.5, 3.6, gold);
        rect(g, 14, 14, 2, 2, butter);
        for (const [x, y] of [[0, 0], [S - 3, 0], [0, S - 3], [S - 3, S - 3]] as const) rect(g, x, y, 3, 3, gold);
        return true;
      }
      // a plump red pillow (lit top band, one seam) over a wooden spring box with a gold coil
      rect(g, 0, 0, S, 18, crimson);
      rect(g, 0, 0, S, 1, red);
      rect(g, 3, 2, 18, 2, rose);
      rect(g, 0, 15, S, 3, deep); // the seam under the bulge
      rect(g, 14, 10, 4, 3, gold); // the button of this side
      rect(g, 14, 10, 1, 1, butter);
      rect(g, 0, 8, 2, 8, gold); // tassels at both corners
      rect(g, S - 2, 8, 2, 8, gold);
      rect(g, 0, 18, S, S - 18, oak);
      rect(g, 0, 18, S, 1, tan);
      rect(g, 0, 29, S, 3, walnut);
      for (let x = 0; x < S; x++) rect(g, x, 21 + Math.abs(((x + 3) % 8) - 4), 1, 2, gold); // the coil
      rect(g, 3, 20, 2, 2, oak);
      rect(g, 3, 21, 1, 1, oak);
      return true;
    }
    case 'hawser': {
      const [oak, walnut, tan, cream, sand] = [hex('oak'), hex('walnut'), hex('tan'), hex('cream'), hex('sand')];
      if (top) {
        // sawn end grain: three rings and one split
        rect(g, 0, 0, S, S, tan);
        for (const inset of [3, 8, 12]) {
          rect(g, inset, inset, S - inset * 2, 2, oak);
          rect(g, inset, S - inset - 2, S - inset * 2, 2, oak);
          rect(g, inset, inset, 2, S - inset * 2, oak);
          rect(g, S - inset - 2, inset, 2, S - inset * 2, oak);
        }
        rect(g, 15, 15, 2, 2, walnut);
        rect(g, 20, 20, 2, 9, walnut);
        return true;
      }
      // three standing boards with TWO rope wraps: the wraps are the feature (lighter than anything else on the face)
      rect(g, 0, 0, S, S, oak);
      rect(g, 2, 0, 5, S, tan); // the lit board
      for (const x of [10, 21]) rect(g, x, 0, 2, S, walnut);
      for (const y of [7, 19]) {
        rect(g, 0, y, S, 5, cream);
        rect(g, 0, y + 4, S, 1, sand);
        for (let x = -4; x < S; x += 6) for (let k = 0; k < 4; k++) rect(g, x + k, y + 3 - k, 2, 1, sand); // the twist
        rect(g, 0, y + 5, S, 1, walnut); // its shadow on the post
      }
      rect(g, 0, 29, S, 3, walnut);
      return true;
    }
    case 'scallop': {
      // B4: ONE big shell fan per face (it was two small mirrored shells in speckle): six ribs from a hinge, a scalloped rim
      const [line, fill] = [hex(look.mortar ?? 'navy'), hex('sand')];
      const [A0, SEC, N] = [(20 * Math.PI) / 180, (140 * Math.PI) / 180 / 6, 6];
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const dx = x - 15.5;
          const dy = 27.5 - y;
          const r = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx);
          if (r < 3.2 && dy > -2) { rect(g, x, y, 1, 1, line); continue; }
          if (dy < 0 || a < A0 || a > A0 + SEC * N) continue;
          const t = (a - A0) / SEC;
          const rim = 18.5 + 3 * Math.abs(Math.sin(Math.PI * t));
          if (r > rim) continue;
          const toRib = Math.abs(t - Math.round(t)) * SEC * r;
          rect(g, x, y, 1, 1, r > rim - 2 || toRib < 1 ? line : Math.floor(t) % 2 === 0 ? fill : hex(look.base));
        }
      return true;
    }
    default:
      return false;
  }
}
