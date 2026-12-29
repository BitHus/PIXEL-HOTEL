// A firm contact shadow under a person: a soft-edged dark disc on the floor at the feet (K0 Readability, VS 5).
// ONE shared geometry and ONE shared material for everybody; size and fade go by the mesh scale (no per-person material).
import * as THREE from 'three';

const SIZE = 0.62; // disc radius in world units: a little wider than the feet and hips of the blocky figure
/** 12 sides: the picture is clear at the rim, so the corners never show (29 Dec, was 20). */
let geo: THREE.CircleGeometry | null = null;
let mat: THREE.MeshBasicMaterial | null = null;

function texture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Firm core, soft edge: dark warm brown rather than pure black.
  r.addColorStop(0, 'rgba(12,6,3,0.95)');
  r.addColorStop(0.5, 'rgba(12,6,3,0.82)');
  r.addColorStop(1, 'rgba(20,10,6,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A new shadow mesh (shared geometry and material). */
export function contactShadow(): THREE.Mesh {
  geo ??= new THREE.CircleGeometry(SIZE, 12).rotateX(-Math.PI / 2);
  if (!mat) {
    const map = texture();
    mat = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : 0x1a0f08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  }
  const m = new THREE.Mesh(geo, mat);
  m.name = 'contactShadow';
  m.renderOrder = 1;
  m.frustumCulled = false;
  return m;
}

/** Keeps the shadow on the floor under `root` whatever its height; the farther up, the smaller (a person on a stool or in the air). */
export function placeShadow(mesh: THREE.Mesh, rootY: number, lift: number, spread = 1): void {
  mesh.position.y = -rootY + 0.015;
  const s = Math.max(0.35, 1 - 0.55 * (rootY + lift)) * spread;
  mesh.scale.set(s, 1, s);
}
