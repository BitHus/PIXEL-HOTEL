// THE EVERYDAY CASK of the tavern (24 Dec, from the owner's sheet; out of tavernCraft.ts on 30 Dec so that the title loads the cask without the whole
// furniture set): staves, iron hoops with rivets, a sunk head and the brass tap.
import type * as THREE from 'three';
import { Craft, type Tone } from './craft.ts';

const belly: readonly (readonly [number, number])[] = [[0.335, 0], [0.405, 0.24], [0.42, 0.4425], [0.405, 0.645], [0.335, 0.885]];
/** The height of a cask's head (scale 1): what stands on it stands here. */
export const CASK_HEAD = 0.885;
/** The radius of the cask at height y (0 to 0.885). */
export function caskR(y: number): number {
  for (let i = 1; i < belly.length; i++) if (y <= belly[i]![1]) {
    const [a, b] = [belly[i - 1]!, belly[i]!];
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  }
  return belly.at(-1)![0];
}
/**
 * A stave cask, 0.905 high at scale 1 (foot at 0): every stave its own tone, iron hoops with rivets, a boarded head sunk in the rim.
 * `slim` = fewer hoops and sides, for casks that lie in a stack.
 */
export function caskOf(c: Craft, tone: Tone = 'oak', slim = false, hoops: readonly (readonly [number, number])[] = slim ? [[0.1, 0.19], [0.69, 0.78]] : [[0.05, 0.13], [0.27, 0.35], [0.55, 0.63], [0.76, 0.84]], iron: Tone = 'petrol'): void {
  const n = slim ? 12 : 14;
  c.turn([[0, 0], ...belly, [0, 0.885]], n, tone, 0, 0, 0, { staves: true, boards: 4, tones: ['oak', ...belly.slice(1).map(() => tone), 'honey'] });
  c.turn([[0.336, 0.86], [0.352, 0.905], [0.3, 0.905], [0.296, 0.883]], n, 'chestnut', 0, 0, 0, { trim: true });
  for (const [y0, y1] of hoops) c.band(caskR(y0) + 0.004, y0, y1, 0.014, n, iron, 0, 0, 0, caskR(y1) + 0.004);
  if (slim) return;
  for (const [y0, y1] of hoops.length > 2 ? hoops.slice(1, 3) : hoops) for (const a of [0.45, 2.7, 4.6]) {
    const y = (y0 + y1) / 2;
    const r = (caskR(y) + 0.018) * Math.cos(Math.PI / n);
    const k = (Math.floor((a / (Math.PI * 2)) * n) / n) * Math.PI * 2;
    c.stud([Math.cos(k) * r, y, Math.sin(k) * r], [Math.cos(k), 0, Math.sin(k)], 0.026);
  }
}
/** The brass tap of a standing cask: a plate, a bent spout and a cross handle, facing +z from z. */
export function spigot(c: Craft, x: number, y: number, z: number, s = 1): void {
  c.at([x, y, z], [0, 0, 0], s, () => {
    c.turn([[0, 0], [0.062, 0], [0.056, 0.03], [0, 0.03]], 6, 'brassDark', 0, 0, -0.012, { rot: [Math.PI / 2, 0, 0] });
    c.tube([[0, 0, 0], [0, 0, 0.09], [0, -0.03, 0.125], [0, -0.075, 0.13]], 0.03, 'brass');
    c.board(0.03, 0.07, 0.03, 'brass', 0, 0.02, 0.07, { edge: 0.008 });
    c.board(0.12, 0.03, 0.036, 'brass', 0, 0.082, 0.07, { edge: 0.01 });
  });
}

/** The cask by itself (the farm barrel and the icon bake reuse it). */
export function cask(g: THREE.Object3D): void {
  const c = new Craft();
  caskOf(c);
  c.finish(g);
}

/** The cask with its brass tap to the front (+z), its foot at 0. */
export function tappedCask(g: THREE.Object3D): void {
  const c = new Craft();
  caskOf(c);
  spigot(c, 0, 0.21, caskR(0.21) - 0.01);
  c.finish(g);
}
