// A FLOOR OF ITS OWN UNDER SOME STALLS (27 DEC, owner: not one texture for a whole world): boards for the carpenter, the cooper and the fisher by the
// canal, straw for the seed barrow, cut setts for the mason and the smith, a woven rug before the weaver, the odd shelf and the seamstress. The other
// stalls stand on trodden earth. Painted on the town's ground texture (townGround3d.ts), 0 triangles; flat, so walking is unchanged. Looks only.
import { STALL_W, STALLS, type PaletteName } from '@pixel-hotel/shared';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { between, type G } from '../nature/groundPaint.ts';

export type StallFloor = { kind: 'planks' | 'setts' | 'straw' } | { kind: 'rug'; cloth: PaletteName; band: PaletteName };
export const STALL_FLOORS: Readonly<Record<string, StallFloor>> = {
  seed_barrow: { kind: 'straw' },
  plank_peg: { kind: 'planks' },
  hoop_stave: { kind: 'planks' },
  hook_kettle: { kind: 'planks' },
  chip_chisel: { kind: 'setts' },
  square_anvil: { kind: 'setts' },
  loose_thread: { kind: 'rug', cloth: 'plum', band: 'silver' },
  odd_shelf: { kind: 'rug', cloth: 'navy', band: 'silver' },
  bolt_bobbin: { kind: 'rug', cloth: 'crimson', band: 'silver' },
};

/** Boards laid front to back, each its own length. */
function planks(g: G, px: number, c: number, r: number, snow: boolean): void {
  const n = 10;
  const w = (STALL_W + 0.9) / n;
  for (let i = 0; i < n; i++) {
    const [y0, y1] = [r - 0.2 - hash2(i, c, 1) * 0.22, r + 2.95 + hash2(i, r, 2) * 0.3];
    const x = c - 0.45 + i * w;
    g.fillStyle = between('walnut', 'forest', 0.3);
    g.fillRect(x * px, y0 * px, w * px, (y1 - y0) * px + 2);
    g.fillStyle = between('tan', 'forest', (snow ? 0.18 : 0.2) + hash2(i, r, 3) * 0.16);
    g.fillRect(x * px + 1, y0 * px, w * px - 2, (y1 - y0) * px);
    // One butt joint a board, a nail on both sides of it.
    const j = r + 0.3 + hash2(i, c, 4) * 2.2;
    g.fillStyle = between('walnut', 'forest', 0.3);
    g.fillRect(x * px, j * px, w * px, 2);
    g.fillRect((x + w / 2) * px - 1, j * px - 5, 2, 2);
    g.fillRect((x + w / 2) * px - 1, j * px + 5, 2, 2);
  }
}

/** Small cut stones in rows, whole ones missing at the edge. */
function setts(g: G, px: number, c: number, r: number, snow: boolean): void {
  const [w, h] = [0.52, 0.3];
  for (let j = 0; j < 12; j++)
    for (let i = -1; i < 9; i++) {
      const [x, y] = [c - 0.6 + (i + (j % 2) / 2) * w, r - 0.25 + j * h];
      const out = Math.max(c - 0.3 - x, x + w - (c + STALL_W + 0.35), y + h - (r + 3), 0);
      if (out > 0.5 || (out > 0 && hash2(i + 9, j, c) < 0.45)) continue;
      g.fillStyle = between('slate', 'steel', 0.45);
      g.fillRect(x * px, y * px, w * px, h * px);
      g.fillStyle = between('steel', 'cream', (snow ? 0.26 : 0.3) + hash2(i, j, r) * 0.18);
      g.fillRect(x * px + 1, y * px + 1, w * px - 2, h * px - 3);
    }
}

/** Loose straw, thick by the counter and thinner outward. */
function straw(g: G, px: number, c: number, r: number, snow: boolean): void {
  g.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const [u, v] = [hash2(i, 1, c) + hash2(i, 2, c) - 1, hash2(i, 3, c) + hash2(i, 4, c) - 1];
    const [x, y] = [c + STALL_W / 2 + u * 2.4, r + 1.6 + v * 2];
    const [a, l] = [hash2(i, 5, r) * Math.PI, 0.09 + hash2(i, 6, r) * 0.1];
    g.strokeStyle = between('cream', snow ? 'steel' : 'tan', 0.15 + hash2(i, 7, r) * 0.5);
    g.lineWidth = px / 20;
    g.beginPath();
    g.moveTo((x - Math.cos(a) * l) * px, (y - Math.sin(a) * l) * px);
    g.lineTo((x + Math.cos(a) * l) * px, (y + Math.sin(a) * l) * px);
    g.stroke();
  }
}

/** A woven rug before the counter: a muted cloth, two plain bands at each end, a short fringe. */
function rug(g: G, px: number, c: number, r: number, cloth: PaletteName, band: PaletteName): void {
  const [x, y, w, h] = [c + 0.15, r + 2.08, STALL_W - 0.3, 1.12];
  const q = (dx: number, dy: number, ww: number, hh: number, f: string): void => {
    g.fillStyle = f;
    g.fillRect(Math.round((x + dx) * px), Math.round((y + dy) * px), Math.round(ww * px), Math.round(hh * px));
  };
  q(-0.04, 0.03, w + 0.08, h + 0.05, 'rgba(38,43,68,0.28)');
  for (let i = 0; i < 9; i++) for (const e of [-0.12, w]) q(e, 0.04 + (i * h) / 9, 0.12, 0.06, between(band, 'tan', 0.3));
  q(0, 0, w, h, between(cloth, 'steel', 0.35));
  for (const [e, ww] of [[0.14, 0.12], [0.34, 0.06]] as const) for (const xx of [e, w - e - ww]) q(xx, 0, ww, h, between(band, cloth, 0.3));
  for (let k = 1; k < 8; k++) q(0, (k * h) / 8, w, 1 / px, 'rgba(38,43,68,0.12)');
}

export function stallFloors(g: G, px: number, snow: boolean): void {
  for (const s of STALLS) {
    const f = STALL_FLOORS[s.id];
    if (!f) continue;
    if (f.kind === 'rug') rug(g, px, s.cell.c, s.cell.r, f.cloth, f.band);
    else ({ planks, setts, straw })[f.kind](g, px, s.cell.c, s.cell.r, snow);
  }
}
