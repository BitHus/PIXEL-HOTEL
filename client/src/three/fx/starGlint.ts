// 17 Dec: a flat FOUR-POINT STAR (a sparkle glint) in the XY plane, to be turned toward the camera. Replaces small white octahedra
// that read as floating squares (a glitch) on a phone.
import * as THREE from 'three';

/** A four-point star: tips at radius r, waist at `inner` (both world units). */
export function starGeometry(r: number, inner: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const d = i % 2 === 0 ? r : inner;
    if (i === 0) sh.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    else sh.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  return new THREE.ShapeGeometry(sh);
}
