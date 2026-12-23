// MIDWINTER LIGHTS falling snow (outside only): ONE THREE.Points object of SNOW_COUNT flakes in a box around the avatar. The flakes fall,
// sway a little and wrap inside the box, so the snow always surrounds the camera without more geometry. Only while a season look is on AND
// Effects is Full AND motion is not reduced (the caller passes `allowed`); otherwise the object is hidden and nothing updates.
// snowFlake() is the pure step (tested); the indoor light rig is not involved.
import * as THREE from 'three';

export const SNOW_COUNT = 240;
/** The box the flakes live in, in blocks: half-width on x / z and the height. */
export const SNOW_HALF = 13;
export const SNOW_HEIGHT = 14;
const FALL = 1.5;
const SWAY = 0.35;

/** One flake's next position: falls at FALL * (0.6..1.2) blocks/s, sways with its phase, wraps in the box (x, z in -HALF..HALF, y in 0..HEIGHT). */
export function snowFlake(p: { x: number; y: number; z: number }, speed: number, phase: number, dt: number, t: number): { x: number; y: number; z: number } {
  let y = p.y - FALL * speed * dt;
  if (y < 0) y += SNOW_HEIGHT;
  const x = p.x + Math.sin(t * 0.8 + phase) * SWAY * dt;
  const z = p.z + Math.cos(t * 0.6 + phase) * SWAY * dt;
  return { x, y, z };
}

const unit = (i: number, k: number): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export function createSnowfall3d(scene: THREE.Object3D) {
  const pos = new Float32Array(SNOW_COUNT * 3);
  const speed = new Float32Array(SNOW_COUNT);
  const phase = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    pos[i * 3] = (unit(i, 1) * 2 - 1) * SNOW_HALF;
    pos[i * 3 + 1] = unit(i, 2) * SNOW_HEIGHT;
    pos[i * 3 + 2] = (unit(i, 3) * 2 - 1) * SNOW_HALF;
    speed[i] = 0.6 + unit(i, 4) * 0.6;
    phase[i] = unit(i, 5) * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SNOW_COUNT * 3), 3));
  const material = new THREE.PointsMaterial({ color: 0xffffff, size: 0.2, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
  const points = new THREE.Points(geo, material);
  points.name = 'midwinter-snow';
  points.frustumCulled = false;
  points.visible = false;
  points.raycast = () => {};
  scene.add(points);
  let last = 0;

  return {
    points,
    /** Shows / hides the snow (the caller decides: season on, Effects Full, motion not reduced). */
    setOn(on: boolean): void {
      points.visible = on;
    },
    /** LW7: draws only the first n flakes (the weather's amount); SNOW_COUNT = all. */
    setCount(n: number): void {
      geo.setDrawRange(0, Math.max(0, Math.min(SNOW_COUNT, Math.round(n))));
    },
    /** Moves the flakes and centres the box on `at` (the avatar's feet). */
    update(dt: number, t: number, at: { x: number; y: number; z: number }): void {
      if (!points.visible) return;
      const d = Math.min(dt, 0.1);
      const out = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const n = snowFlake({ x: pos[i * 3]!, y: pos[i * 3 + 1]!, z: pos[i * 3 + 2]! }, speed[i]!, phase[i]!, d, t);
        // wrap x / z: the box follows the avatar, so a flake that falls out of it re-enters on the other side
        const dx = at.x + n.x;
        const dz = at.z + n.z;
        pos[i * 3] = n.x > SNOW_HALF ? -SNOW_HALF : n.x < -SNOW_HALF ? SNOW_HALF : n.x;
        pos[i * 3 + 1] = n.y;
        pos[i * 3 + 2] = n.z > SNOW_HALF ? -SNOW_HALF : n.z < -SNOW_HALF ? SNOW_HALF : n.z;
        out.setXYZ(i, dx, at.y - 2 + n.y, dz);
      }
      out.needsUpdate = true;
      last = t;
    },
    get lastT(): number {
      return last;
    },
    dispose(): void {
      scene.remove(points);
      geo.dispose();
      material.dispose();
    },
  };
}
