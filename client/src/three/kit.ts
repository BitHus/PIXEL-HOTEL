// 3D test: shared materials and tiny mesh helpers. 1 unit = one build cell (32 world px).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { type FlameLook, flameMesh } from './fx/flame3d.ts';

export const U = 32;

export const hex = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(name: PaletteName, glow = 0): THREE.MeshStandardMaterial {
  const key = `${name}:${glow}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex(name), roughness: 0.85, metalness: 0 });
    if (glow > 0) {
      m.emissive = new THREE.Color(hex(name));
      m.emissiveIntensity = glow;
    }
    mats.set(key, m);
  }
  return m;
}

function add<T extends THREE.Mesh>(parent: THREE.Object3D, mesh: T, x: number, y: number, z: number): T {
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A soft-edged box; y is its BOTTOM. */
export function box(p: THREE.Object3D, w: number, h: number, d: number, color: PaletteName | THREE.Material, x = 0, y = 0, z = 0, round = 0.04): THREE.Mesh {
  const r = Math.min(round, w / 2.2, h / 2.2, d / 2.2);
  const geo = r > 0.005 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  return add(p, new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color), x, y + h / 2, z);
}

/** A cylinder; y is its BOTTOM. */
export function cyl(p: THREE.Object3D, rTop: number, rBottom: number, h: number, color: PaletteName | THREE.Material, x = 0, y = 0, z = 0, sides = 10): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, h, sides);
  return add(p, new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color), x, y + h / 2, z);
}

export function ball(p: THREE.Object3D, r: number, color: PaletteName | THREE.Material, x = 0, y = 0, z = 0, detail = 1): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  return add(p, new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color), x, y, z);
}

/** A repeating hand-made pixel texture drawn on a canvas, never smoothed. */
export function pixelTexture(size: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  let seed = 7;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  draw(canvas.getContext('2d')!, rnd);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Flame {
  mesh: THREE.Mesh;
  light: THREE.PointLight | null;
  base: number;
  phase: number;
}

/** Every flame flickers from one list. */
export const flames: Flame[] = [];

/** True when the player asked the system for less motion: candles then burn steady. */
const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = (): boolean => motionQuery?.matches ?? false;

/**
 * VS 15 candle rhythm: the size/brightness factor of one flame at time t (seconds). Every flame has its own slow breath,
 * a small quicker shimmer and a rare soft dip, all derived from its phase, so no two candles pulse together. Pure, ~0.8..1.0.
 */
export function flameFactor(phase: number, t: number, reduced = false): number {
  if (reduced) return 0.9;
  const r = (phase * 0.6180339) % 1;
  const slow = Math.sin(t * (0.7 + r * 0.9) + phase) * 0.06;
  const shimmer = Math.sin(t * (3.1 + r * 2.7) + phase * 2) * 0.035;
  const dip = Math.max(0, Math.sin(t * (0.23 + r * 0.17) + phase * 3) - 0.9) * -1.2;
  return 0.9 + slow + shimmer + dip;
}

/** TRUE COLOURS 25 DEC: what a candle or a lamp gives the things round it. The flame itself is orange; its light is a warm white (pure orange made white cloth and grey stone orange). */
export const FLAME_LIGHT = '#ffc08a';

export function flame(p: THREE.Object3D, x: number, y: number, z: number, size: number, light = 0, range = 4, look?: FlameLook): void {
  // A chunky layered flame (fx/flame3d.ts: tongues, core, embers, glow; it animates itself), base at (x, y, z).
  const mesh = flameMesh(size, look);
  mesh.position.set(x, y, z);
  p.add(mesh);
  let l: THREE.PointLight | null = null;
  if (light > 0) {
    l = new THREE.PointLight(FLAME_LIGHT, light, range, 1.6);
    l.position.set(x, y + size * 2, z);
    p.add(l);
  }
  flames.push({ mesh, light: l, base: light, phase: flames.length * 1.7 });
}

/** True when `o` is `root` or stands under it. */
export const inside = (o: THREE.Object3D, root: THREE.Object3D): boolean => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
  return false;
};

/**
 * Takes every flame under `root` out of the shared flicker list (a model that leaves the room, a ghost). Without it kit.flames
 * grows with every rebuilt model. dispose: the flame cones' own geometry is freed too (the model is gone for good).
 * Returns the flames that were dropped.
 */
export function dropFlames(root: THREE.Object3D, dispose = true): Flame[] {
  const out: Flame[] = [];
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i]!;
    if (!inside(f.mesh, root)) continue;
    flames.splice(i, 1);
    if (dispose && !f.mesh.geometry.userData.shared) f.mesh.geometry.dispose();
    out.push(f);
  }
  return out;
}

const extraMats = new Map<string, THREE.MeshStandardMaterial>();
/** A shared material with its own look: rough/metal for brass and iron, opacity for glass, glow for embers and lit glass. */
export function matLook(name: PaletteName, o: { rough?: number; metal?: number; opacity?: number; glow?: number }): THREE.MeshStandardMaterial {
  const key = `${name}:${o.rough ?? ''}:${o.metal ?? ''}:${o.opacity ?? ''}:${o.glow ?? ''}`;
  let m = extraMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex(name), roughness: o.rough ?? 0.85, metalness: o.metal ?? 0 });
    if (o.opacity !== undefined && o.opacity < 1) {
      m.transparent = true;
      m.opacity = o.opacity;
      m.depthWrite = false;
    }
    if (o.glow) {
      m.emissive = new THREE.Color(hex(name));
      m.emissiveIntensity = o.glow;
    }
    extraMats.set(key, m);
  }
  return m;
}
