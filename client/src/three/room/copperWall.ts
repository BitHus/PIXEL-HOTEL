// THE COPPER WALL (picked 29 Dec): riveted plates, like the belly of a brewing kettle. Painted on a sheet of 384 px = 8 units, 48 px a unit; its last row
// is the floor line. What makes copper read: clear plates with an edge, rivets, and a big soft light that lies differently on every plate.
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { mix, mod, type Paint, type RGB, Sheet, top } from './stylePaints.ts';

// stylePaints.ts and this file import each other: only plain numbers and functions here, nothing runs while loading.
const CU_DEEP: RGB = [189, 103, 70];
const CU: RGB = [239, 159, 117];
const CU_LIT: RGB = [255, 199, 159];
const CU_HOT: RGB = [255, 224, 194];
/** Copper in light t: 0 deep to 1 bright, in soft steps. */
const cu = (t: number): RGB => {
  const k = Math.round(Math.max(0, Math.min(1, t)) * 9) / 9;
  return k < 0.5 ? mix(CU_DEEP, CU, k * 2) : k < 0.9 ? mix(CU, CU_LIT, (k - 0.5) * 2.3) : CU_HOT;
};
/** A domed rivet: a bright head, one thin shade under it. */
function rivet(s: Sheet, x: number, h: number): void {
  const y = top(s.n, h);
  for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if ((a - 1) ** 2 + (b - 1) ** 2 <= 5) s.put(x + a, y + b, CU_DEEP, 0.9);
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= 5) s.put(x + a, y + b, a + b < 0 ? CU_HOT : a + b > 2 ? CU : CU_LIT);
}
/** One sheet (left x0, foot h0): a soft light lies slanting over it, elsewhere on each; `edge` px of rolled rim. */
function sheet(s: Sheet, x0: number, h0: number, w: number, h: number, id: number, edge: number): void {
  const at = 0.2 + tileHash(id, 51) * 0.6; // where the light lies
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x, y, h - 1 - y);
    const [lit, dark] = [x === e || h - 1 - y === e, w - 1 - x === e || y === e];
    const d = Math.abs((x / w) * 0.6 + (y / h) * 0.4 - at);
    const t = 0.46 + (tileHash(id, 52) - 0.5) * 0.14 + (d < 0.03 && tileHash(id, 54) > 0.5 ? 0.5 : d < 0.09 ? 0.32 : d < 0.18 ? 0.14 : d > 0.4 ? -0.16 : 0) + (softNoise(mod(x0 + x, s.n), mod(h0 + y, s.n), s.n, s.n, 16, 53) - 0.5) * 0.08;
    s.put(x0 + x, top(s.n, h0 + y), cu(e < edge ? (dark && !lit ? 0.12 : 0.78) : t));
  }
}
export const copperPlates: Paint = (g, _r, _c, n) => {
  // Broad plates that lap over each other, a row of fat rivets along every lap.
  const s = new Sheet(n);
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 4; i++) {
    const [x0, h0] = [i * 96 + (r % 2) * 48, r * 34 + 4];
    sheet(s, x0, h0, 96, 34, i + r * 7 + 300, 1);
    for (let x = 0; x < 96; x++) for (const [d, k] of [[33, 0.66], [32, 0.82]] as const) s.mul(x0 + x, top(n, h0 + d), k); // the shadow of the plate above
    for (let x = 8; x < 96; x += 16) rivet(s, x0 + x, h0 + 5);
    for (const y of [16, 26]) rivet(s, x0 + 5, h0 + y);
  }
  s.draw(g);
};
