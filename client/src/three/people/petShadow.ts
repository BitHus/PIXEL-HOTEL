// THE SHADOW OF A SMALL ANIMAL beside you (owner 30 Dec: "the game itself already gives shadow"): where a light of the scene casts shadows the animal
// casts its own, like the doll, and nothing is painted under it. Only where none does (Low quality) a faint disc keeps it on the ground.
import * as THREE from 'three';
import { contactShadow } from './contactShadow.ts';

export const FAINT_SHADOW = 0.3;
/** A light weaker than this throws no shadow you can see. */
const WEAK = 0.15;
/** How often a scene without a casting light is searched again, ms. */
const SEARCH_MS = 1000;

const found = new WeakMap<THREE.Object3D, { light: THREE.Light | null; at: number }>();

/** Does a light of this object's scene cast shadows now? */
export function sunCasts(o: THREE.Object3D, now = performance.now()): boolean {
  let top = o;
  while (top.parent) top = top.parent;
  const works = (l: THREE.Light | null): boolean => !!l && l.castShadow && l.visible && l.intensity > WEAK;
  const last = found.get(top);
  if (last && (works(last.light) || now - last.at < SEARCH_MS)) return works(last.light);
  let light: THREE.Light | null = null;
  top.traverse((c) => { if (!light && works(c as THREE.Light)) light = c as THREE.Light; });
  found.set(top, { light, at: now });
  return light !== null;
}

/** The faint disc, for petShade() below. Its material is its own: dispose it with the animal. */
export function faintShadow(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const m = contactShadow() as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  m.material = m.material.clone();
  m.material.opacity = FAINT_SHADOW;
  return m;
}
