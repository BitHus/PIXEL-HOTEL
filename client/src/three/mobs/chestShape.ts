// THE CHEST (sheet crypte.png, 24 Dec): planks between four iron posts, a round barrel lid with an iron hoop at each end, a shield of a lock. ONE recipe
// for the crypt's chests (crypt/cryptModels.ts buildChest) and for the mimic that plays one (beasts.ts), so nobody can tell them apart.
import type * as THREE from 'three';
import type { MobKit, PartOpts, Tint } from './mobKit.ts';
import { IRON, IRON_LIT } from './undead.ts';

/** Its size: the lid turns on the back edge, at (0, H, -D / 2) of the base. */
export const CHEST = { w: 0.64, h: 0.36, d: 0.44 } as const;
interface ChestLook { wood: Tint; woodLit: Tint; iron: Tint; ironLit: Tint; lock: Tint; mat: PartOpts['mat']; metal: PartOpts['mat'] }
export const CHEST_LOOKS: Readonly<Record<'wooden' | 'golden', ChestLook>> = {
  wooden: { wood: ['walnut', 'oak', 0.45], woodLit: ['oak', 'tan', 0.25], iron: IRON, ironLit: IRON_LIT, lock: IRON_LIT, mat: 'wood', metal: 'iron' },
  golden: { wood: ['gold', 'oak', 0.3], woodLit: ['gold', 'butter', 0.4], iron: ['oak', 'rust', 0.4], ironLit: ['gold', 'clay', 0.5], lock: 'red', mat: 'brass', metal: 'brass' },
};

export function chestParts(k: MobKit, base: THREE.Group, lid: THREE.Group, look: ChestLook): void {
  const { w, h, d } = CHEST;
  const wood = { mat: look.mat, to: look.woodLit, grain: 'x', r: 0.018 } as const;
  const iron = { mat: look.metal, to: look.ironLit, outline: false, r: 0.016 } as const;
  // Three planks high, the middle one a hair proud.
  for (const [i, y] of [0.085, 0.18, 0.275].entries()) k.box(base, w - 0.05, 0.098, d - (i === 1 ? 0.035 : 0.05), look.wood, 0, y, 0, { ...wood, outline: i === 1 });
  k.box(base, w, 0.05, d, look.iron, 0, 0.025, 0, iron);
  k.box(base, w + 0.01, 0.05, d + 0.01, look.iron, 0, h - 0.026, 0, iron);
  k.box(base, w - 0.12, 0.012, d - 0.12, 'outline', 0, h + 0.002, 0, { r: 0, outline: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.box(base, 0.1, h - 0.02, 0.1, look.iron, x * (w / 2 - 0.045), h / 2, z * (d / 2 - 0.045), { ...iron, r: 0.024 });
    for (const y of [0.1, 0.26]) k.gem(base, 0.02, look.ironLit, x * (w / 2 - 0.045), y, z * (d / 2 + 0.004), { outline: false });
  }
  k.box(lid, w + 0.01, 0.055, d + 0.01, look.iron, 0, 0.03, d / 2, iron);
  k.arch(lid, w - 0.06, 0.2, d - 0.05, look.wood, 0, 0.045, d / 2, wood);
  for (const x of [-1, 1]) k.arch(lid, 0.1, 0.225, d, look.iron, x * (w / 2 - 0.05), 0.045, d / 2, iron);
  for (const x of [-1, 1]) k.gem(lid, 0.022, look.ironLit, x * (w / 2 - 0.05), 0.2, d / 2 + 0.16, { outline: false });
  // The lock hangs over the rim.
  k.loft(lid, [[-0.1, 0.05, 0.05], [-0.04, 0.14, 0.055], [0.06, 0.15, 0.055], [0.07, 0.13, 0.045]], look.lock, { ...iron, sides: 6, at: [0, 0, d + 0.012], to: look.ironLit });
  k.box(lid, 0.024, 0.05, 0.012, 'ink', 0, 0.008, d + 0.042, { r: 0, outline: false });
}
