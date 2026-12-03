// LW7 RAIN (outside only): the snowfall3d.ts path for rain and drizzle. ONE THREE.LineSegments of RAIN_MAX short streaks in a box around the
// avatar (1 draw call, 0 triangles); the streaks fall fast with a slight slant and wrap inside the box. setCount draws only the first n
// (weatherAmount picks n: skyLook.ts precipOf). Hidden = nothing updates. rainDrop() is the pure step (tested).
import * as THREE from 'three';
import { paletteColor } from '@pixel-hotel/shared';
import { RAIN_MAX } from './skyLook.ts';
import { SNOW_HALF, SNOW_HEIGHT } from './snowfall3d.ts';

const FALL = 11;
/** Streak length (blocks) and the wind slant (x per y). */
export const RAIN_LEN = 0.45;
const SLANT = 0.18;

/** One drop's next position: falls at FALL * (0.8..1.2) blocks/s, drifts with the slant, wraps in the box (y in 0..SNOW_HEIGHT). */
export function rainDrop(p: { x: number; y: number; z: number }, speed: number, dt: number): { x: number; y: number; z: number } {
  const fall = FALL * speed * dt;
  let y = p.y - fall;
  let x = p.x + fall * SLANT;
  if (y < 0) y += SNOW_HEIGHT;
  if (x > SNOW_HALF) x -= 2 * SNOW_HALF;
  return { x, y, z: p.z };
}

const unit = (i: number, k: number): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export function createRainfall3d(scene: THREE.Scene) {
  const pos = new Float32Array(RAIN_MAX * 3);
  const speed = new Float32Array(RAIN_MAX);
  for (let i = 0; i < RAIN_MAX; i++) {
    pos[i * 3] = (unit(i, 11) * 2 - 1) * SNOW_HALF;
    pos[i * 3 + 1] = unit(i, 12) * SNOW_HEIGHT;
    pos[i * 3 + 2] = (unit(i, 13) * 2 - 1) * SNOW_HALF;
    speed[i] = 0.8 + unit(i, 14) * 0.4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAIN_MAX * 6), 3));
  geo.setDrawRange(0, 0);
  const material = new THREE.LineBasicMaterial({ color: paletteColor('silver'), transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geo, material);
  lines.name = 'realm-rain';
  lines.frustumCulled = false;
  lines.visible = false;
  lines.raycast = () => {};
  scene.add(lines);
  let count = 0;

  return {
    lines,
    /** Draws the first n streaks (0 = hidden). */
    setCount(n: number): void {
      count = Math.max(0, Math.min(RAIN_MAX, Math.round(n)));
      lines.visible = count > 0;
      geo.setDrawRange(0, count * 2);
    },
    get count(): number {
      return count;
    },
    /** Moves the streaks and centres the box on `at` (the avatar's feet). */
    update(dt: number, at: { x: number; y: number; z: number }): void {
      if (!lines.visible) return;
      const d = Math.min(dt, 0.1);
      const out = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        const n = rainDrop({ x: pos[i * 3]!, y: pos[i * 3 + 1]!, z: pos[i * 3 + 2]! }, speed[i]!, d);
        pos[i * 3] = n.x;
        pos[i * 3 + 1] = n.y;
        const x = at.x + n.x;
        const y = at.y - 2 + n.y;
        const z = at.z + n.z;
        out.setXYZ(i * 2, x, y, z);
        out.setXYZ(i * 2 + 1, x - RAIN_LEN * SLANT, y + RAIN_LEN, z);
      }
      out.needsUpdate = true;
    },
    dispose(): void {
      scene.remove(lines);
      geo.dispose();
      material.dispose();
    },
  };
}
