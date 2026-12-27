// SHINE (27 Dec, owner: pearls must look like pearls, gold like gold, and it must run on a phone): the polished materials of the finish
// (models/finish.ts), worked out per pixel from the way a surface looks. No light, no reflection of the room, no picture, no draw call of its own:
// the parts stay in the one shared material of the furniture. What is not polished skips it.
//
// HOW TO USE
// - On the bench (models/craft.ts): give a part a tone that is made of it ('pearl', 'gold', 'goldLit', 'silver', 'silverLit'); a new tone goes into
//   MADE_OF there with 'pearl' | 'gold' | 'silver' | 'glass' | 'gem'.
// - A pearl anywhere: `pearlBall(group, r, x, y, z)`. Any other mesh or group: `shiny(object, 'gold', '#cf9a3c')`.
// - glass = coloured glass that you do not look through; gem = a stone with flat faces. Everything dims with the room: nothing here gives light.
import * as THREE from 'three';
import { Craft, type Tone } from './craft.ts';
import { finishMaterialLean, finishParts, settleFinish, type FinishMat } from './finish.ts';
import { SHINE } from './shineGlsl.ts';

export type Shine = keyof typeof SHINE;

/** A round pearl: 16 x 11 pieces, so its outline stays round close by. 320 triangles; `sides` = fewer for beads. */
export function pearlOn(c: Craft, r: number, x: number, y: number, z: number, sides = 16, tone: Tone = 'pearl'): void {
  const rows = Math.max(4, Math.round(sides * 0.65));
  c.turn(Array.from({ length: rows + 1 }, (_, i) => { const a = (i / rows) * Math.PI; return [i === 0 || i === rows ? 0 : Math.sin(a) * r, -Math.cos(a) * r] as const; }), sides, tone, x, y, z);
}
/** The same as a piece of its own (a live part, a model of plain parts). */
export function pearlBall(g: THREE.Object3D, r: number, x = 0, y = 0, z = 0, sides = 16, tone: Tone = 'pearl'): void {
  const c = new Craft(0, 0);
  pearlOn(c, r, x, y, z, sides, tone);
  c.finish(g);
}

/** Turns the meshes of a finished group into one of the polished materials; their geometry must be their own. */
export function shiny<T extends THREE.Object3D>(root: T, kind: Shine, color: THREE.ColorRepresentation): T {
  settleFinish();
  const tone = new THREE.Color(color);
  const parts: { geo: THREE.BufferGeometry; mat: FinishMat; vary: number }[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = o.geometry as THREE.BufferGeometry;
    const n = geo.attributes.position!.count;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [tone.r, tone.g, tone.b][i % 3]!), 3));
    parts.push({ geo, mat: kind, vary: 0 });
    o.material = finishMaterialLean();
  });
  finishParts(parts, { foot: 0, ao: 0, budget: 0, lean: true });
  return root;
}
