// THE PICTURE TO KEEP FREE while a line is out (or a catch is held up): the angler, the rod tip, the line and the bobber. 25 DEC (owner: no
// dots): the park's scenery stays whole; the doll, the rod, the line and the bobber show through it (core/avatarXray3d.ts). Only small
// free-standing things that fade as a whole ask for these points (outdoors/pierBoard3d.ts). Look only.
import * as THREE from 'three';

const OPEN_MS = 260;

/** The next fade: eases to `on` in OPEN_MS (at once with reduced motion). */
export function seeStep(k: number, on: boolean, dtMs: number, cut: boolean): number {
  if (cut) return on ? 1 : 0;
  const d = dtMs / OPEN_MS;
  return on ? Math.min(1, k + d) : Math.max(0, k - d);
}

const a = new THREE.Vector3();
const b = new THREE.Vector3();
let open = false;

/** Per frame: the picture to keep free (null = none). `at` = the angler's feet, `bobber` null = the catch is held up. */
export function setLakeSee(see: { at: THREE.Vector3; bobber: THREE.Vector3 | null } | null): void {
  open = see !== null;
  if (!see) return;
  a.copy(see.at).y += 0.95;
  b.copy(see.bobber ?? a);
}

/** The points a small free-standing thing must not hide now; empty = no picture. */
export function seePoints(): THREE.Vector3[] {
  if (!open) return [];
  const out = [a.clone(), a.clone().setY(a.y + 0.7)];
  // The rod rises to its tip (about 1 above the middle, a third of the way out), then the line comes down to the bobber.
  for (let k = 0.1; k <= 1.001; k += 0.15) out.push(a.clone().lerp(b, k).setY(k < 0.35 ? a.y + (k / 0.35) * 0.95 : a.y + 0.95 + (b.y - a.y - 0.95) * ((k - 0.35) / 0.65)));
  return out;
}
