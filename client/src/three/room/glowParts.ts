// Glow parts of on/off pieces (lamps, fires): the lit glass and embers of a model whose type can be switched off. They stay OUT of
// the room's merged batch (userData.dynamic) and get their own material copy, so game/itemUse3d.ts can dim them with the flame.
// Only on/off types do this (a few pieces per room), so the draw calls stay low. Flames (kit.flames) are not glow parts.
import * as THREE from 'three';
import { flames } from '../kit.ts';

/** A glow part: its material is its own copy; userData.glowBase = the full emissive intensity. */
export type GlowPart = THREE.Mesh & { material: THREE.MeshStandardMaterial };

const glows = (m: THREE.Material | THREE.Material[]): m is THREE.MeshStandardMaterial =>
  m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity > 0 && (m.emissive.r > 0 || m.emissive.g > 0 || m.emissive.b > 0);

/** Marks the glowing meshes of a model (not its flames) as dynamic with their own material. Call once per new model. */
export function markGlowParts(model: THREE.Object3D): GlowPart[] {
  const fire = new Set<THREE.Object3D>(flames.map((f) => f.mesh));
  const out: GlowPart[] = [];
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || fire.has(o) || !glows(o.material)) return;
    const own = o.material.clone();
    o.material = own;
    o.userData.dynamic = true;
    o.userData.glowBase = own.emissiveIntensity;
    out.push(o as GlowPart);
  });
  return out;
}

/** The glow parts markGlowParts found under a model. */
export function glowPartsOf(model: THREE.Object3D): GlowPart[] {
  const out: GlowPart[] = [];
  model.traverse((o) => {
    if (o instanceof THREE.Mesh && typeof o.userData.glowBase === 'number') out.push(o as GlowPart);
  });
  return out;
}

/** Sets how lit the glow parts are (0 = off: no glow, 1 = full). */
export function setGlowLevel(parts: readonly GlowPart[], k: number): void {
  const t = Math.min(1, Math.max(0, k));
  for (const p of parts) p.material.emissiveIntensity = (p.userData.glowBase as number) * t;
}

/** Frees the material copies (the model leaves the room for good). */
export function disposeGlowParts(model: THREE.Object3D): void {
  for (const p of glowPartsOf(model)) p.material.dispose();
}
