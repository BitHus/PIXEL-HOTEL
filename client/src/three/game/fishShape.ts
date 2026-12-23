// RARE IN THE WATER (23 Dec): the outline of a fish seen from above, so a rare one has its OWN shadow: a deep carp, a thin pike with a long
// snout, a whiskered catfish, an eel in an S. Made from the same silhouette numbers as its icon (fx/fishCharms3d.ts fishLookOf), so the
// shadow and the catch are one animal. Pure: one closed outline (no overlaps, a see-through shadow stays even), head to +x, 1 unit long.
export interface ShadowLook {
  len: number;
  h: number;
  tail: 'fork' | 'fan' | 'round' | 'shark';
  snout?: 'pointed' | 'flat';
  whiskers?: number;
}
export type Pt = readonly [number, number];

const EEL_STEPS = 14;
function eelOutline(): Pt[] {
  const top: Pt[] = [];
  const low: Pt[] = [];
  for (let i = 0; i <= EEL_STEPS; i++) {
    const k = i / EEL_STEPS;
    const x = 0.5 - k;
    const mid = Math.sin(k * Math.PI * 2.2) * 0.1;
    const w = 0.055 * Math.min(1, 0.35 + k * 6) * (1 - 0.85 * k ** 3);
    top.push([x, mid + w]);
    low.push([x, mid - w]);
  }
  return [...top, ...low.reverse()];
}

/** The outline, from the nose along the upper side to the tail and back. `look` undefined = the eel. */
export function shadowOutline(look: ShadowLook | undefined): Pt[] {
  if (!look) return eelOutline();
  const w = Math.max(0.08, Math.min(0.2, (0.25 * look.h) / look.len));
  const up: Pt[] = [];
  if (look.snout === 'pointed') up.push([0.5, 0.018], [0.34, 0.03], [0.27, w * 0.7]);
  else if (look.snout === 'flat') up.push([0.5, w * 0.55], [0.44, w * 0.95]);
  else up.push([0.5, 0.012], [0.44, w * 0.55], [0.36, w * 0.85]);
  if (look.whiskers) {
    const [x, y] = up[up.length - 1]!;
    up.push([Math.min(0.49, x + 0.14), y + 0.13], [x - 0.05, Math.max(y, w * 0.95)]); // a barbel swept out from the mouth
  }
  up.push([0.2, w], [0.02, w + 0.1], [0.05, w * 0.96], [-0.15, w * 0.68], [-0.32, 0.032]);
  if (look.tail === 'fork') up.push([-0.5, 0.16], [-0.42, 0.01]);
  else if (look.tail === 'shark') up.push([-0.5, 0.2], [-0.4, 0.01]);
  else if (look.tail === 'fan') up.push([-0.44, 0.17], [-0.5, 0.09], [-0.48, 0.01]);
  else up.push([-0.4, 0.085], [-0.48, 0.06], [-0.5, 0.01]);
  return [...up, ...up.map(([x, y]): Pt => [x, -y]).reverse()];
}
