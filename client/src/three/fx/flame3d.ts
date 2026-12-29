// CHUNKY FLAME (owner 2 Dec: "fire is just a lit cone"): every fire in 3D is one mesh of layered flame tongues (a tall main tongue
// and two short side tongues, low-poly teardrops), a warm core (cream at the base) to red tips, three embers that rise and shrink,
// and a soft camera-facing glow disc behind it. ONE draw call per flame, ONE shared material, one cached geometry per size.
// Motion lives in the vertex shader (sway, lick, embers; time from onBeforeRender), so a flame costs no CPU per frame; the
// existing flicker (kit.flames: y scale + light) still runs on top. prefers-reduced-motion: a still flame, no embers.
// Never merged (userData.dynamic): mergeStatic would drop the shader's attributes. Draws only.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';

const lin = (n: PaletteName): THREE.Color => new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(n)]!);

const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** The shared clock and motion switch of every flame (set in onBeforeRender, so no loop has to drive it). */
export const FLAME_UNIFORMS = { uTime: { value: 0 }, uMotion: { value: 1 } };

function tick(): void {
  FLAME_UNIFORMS.uTime.value = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  FLAME_UNIFORMS.uMotion.value = motionQuery?.matches ? 0 : 1;
}

/** A tongue colour ramp: (t = 0 base .. 1 tip, colour). */
type Ramp = readonly (readonly [number, PaletteName])[];
const MAIN: Ramp = [[0, 'cream'], [0.22, 'butter'], [0.48, 'gold'], [0.74, 'orange'], [1, 'red']];
const SIDE: Ramp = [[0, 'butter'], [0.3, 'gold'], [0.62, 'orange'], [1, 'red']];
const EMBER: PaletteName = 'gold';

function rampAt(r: Ramp, t: number): THREE.Color {
  for (let i = 1; i < r.length; i++) {
    const [t1, c1] = r[i]!;
    const [t0, c0] = r[i - 1]!;
    if (t <= t1) return lin(c0).lerp(lin(c1), (t - t0) / (t1 - t0));
  }
  return lin(r[r.length - 1]![1]);
}

/** Teardrop profile (radius share, height share): a round belly low down, a long pointed tip. */
const PROFILE: readonly (readonly [number, number])[] = [[0.0, 0], [0.62, 0.07], [0.97, 0.22], [0.92, 0.4], [0.64, 0.6], [0.3, 0.8], [0, 1]];
/** Breath out of a mouth: a thin stem that swells high up. */
const BREATH_PROFILE: typeof PROFILE = [[0, 0], [0.3, 0.05], [0.5, 0.24], [0.92, 0.42], [0.86, 0.56], [0.4, 0.78], [0, 1]];

interface Buf { pos: number[]; col: number[]; sway: number[]; ph: number[]; ember: number[]; halo: number[] }

function push(b: Buf, p: THREE.Vector3, c: THREE.Color, a: number, sway: number, ph: number, ember: [number, number, number, number], halo: [number, number, number]): void {
  b.pos.push(p.x, p.y, p.z);
  b.col.push(c.r, c.g, c.b, a);
  b.sway.push(sway);
  b.ph.push(ph);
  b.ember.push(...ember);
  b.halo.push(...halo);
}

const NO_EMBER: [number, number, number, number] = [0, 0, 0, -1];
const NO_HALO: [number, number, number] = [0, 0, 0];

/** One tongue: a 6-sided lathe of PROFILE, r x h, at (x, z), leaning by tilt (radians, around z then x). */
function tongue(b: Buf, r: number, h: number, x: number, z: number, tiltZ: number, tiltX: number, ramp: Ramp, ph: number, SEG = 6, y = 0, profile = PROFILE, bend = 0): void {
  const rot = new THREE.Euler(tiltX, 0, tiltZ);
  const ring = (i: number): { p: THREE.Vector3; t: number }[] => {
    const [rs, hs] = profile[i]!;
    const out: { p: THREE.Vector3; t: number }[] = [];
    for (let s = 0; s < SEG; s++) {
      const a = (s / SEG) * Math.PI * 2 + (i % 2 ? Math.PI / SEG : 0) * 0.5;
      out.push({ p: new THREE.Vector3(Math.cos(a) * rs * r + Math.sin(hs * 5) * bend, hs * h, Math.sin(a) * rs * r).applyEuler(rot).add(new THREE.Vector3(x, y, z)), t: hs });
    }
    return out;
  };
  for (let i = 0; i < profile.length - 1; i++) {
    const A = ring(i);
    const B = ring(i + 1);
    for (let s = 0; s < SEG; s++) {
      const a0 = A[s]!;
      const a1 = A[(s + 1) % SEG]!;
      const b0 = B[s]!;
      const b1 = B[(s + 1) % SEG]!;
      const quad = i === 0 ? [[a0, b1, b0]] : i === profile.length - 2 ? [[a0, a1, b0]] : [[a0, b1, b0], [a0, a1, b1]];
      // Corners turned to face out, so the material can draw one side.
      for (const tri of quad) for (const v of [tri[0]!, tri[2]!, tri[1]!]) push(b, v.p, rampAt(ramp, v.t), 1, v.t, ph, NO_EMBER, NO_HALO);
    }
  }
}

/** A small ember (an octahedron) that rises `rise` and shrinks away; centre (x, y, z), life offset w. */
function ember(b: Buf, s: number, x: number, y: number, z: number, w: number, rise: number): void {
  const geo = new THREE.OctahedronGeometry(s, 0); // a polyhedron is already non-indexed (toNonIndexed() would only warn)
  const p = geo.attributes.position as THREE.BufferAttribute;
  const c = lin(EMBER);
  for (let i = 0; i < p.count; i++) push(b, new THREE.Vector3(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z), c, 1, rise, w * 6.28, [x, y, z, w], NO_HALO);
  geo.dispose();
}

/** The glow: a fan facing the camera (offsets in view space), orange in the middle fading to nothing at the rim. */
function halo(b: Buf, r: number, y: number): void {
  const N = 10;
  const mid = lin('orange');
  const centre = new THREE.Vector3(0, y, 0);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    push(b, centre, mid, 0.42, 0, 0, NO_EMBER, [0, 0, 1]);
    push(b, centre, mid, 0, 0, 0, NO_EMBER, [Math.cos(a0) * r, Math.sin(a0) * r, 1]);
    push(b, centre, mid, 0, 0, 0, NO_EMBER, [Math.cos(a1) * r, Math.sin(a1) * r, 1]);
  }
}

const geos = new Map<string, THREE.BufferGeometry>();
/** CH6 'props at 1.3x': a flame of the old size param is drawn 1.4x as big (the cone was too small to read on a phone). */
export const FLAME_SCALE = 1.4;

/** 'tongues' = the common flame; 'hearth' = three fat drops side by side on a wide bed of logs (the great hearth); 'candle' = one slim tongue for a
 * small candle on a model near its triangle limit (50 triangles, no embers); 'breath' = a statue breathing fire: a thin stem out of the mouth, wide and ragged above it. 'torch' = a tall lick with one side tongue on a round head (126 triangles). Each one draw call. */
export type FlameLook = 'tongues' | 'hearth' | 'candle' | 'breath' | 'torch';
/** The licks start halfway up the breath, so they are orange from their foot. */
const LICK: Ramp = [[0, 'gold'], [0.35, 'orange'], [1, 'red']];
const DROP: Ramp = [[0, 'gold'], [0.3, 'orange'], [0.6, 'orange'], [1, 'red']];

/** The flame of size s (the old cone was 0.55 s wide and 1.8 s tall), base at y = 0. Cached per size and look; never dispose it. */
export function flameGeometry(size: number, look: FlameLook = 'tongues'): THREE.BufferGeometry {
  const key = `${look}${size.toFixed(4)}`;
  let g = geos.get(key);
  if (g) return g;
  const s = size * FLAME_SCALE;
  const b: Buf = { pos: [], col: [], sway: [], ph: [], ember: [], halo: [] };
  if (look !== 'breath') halo(b, 1.7 * s, 0.75 * s); // first: drawn under the tongues (one mesh draws in index order)
  if (look === 'hearth') {
    tongue(b, 0.4 * s, 1.55 * s, -1.24 * s, 0.1 * s, 0.06, 0, DROP, 2.1, 5);
    tongue(b, 0.36 * s, 1.4 * s, 1.18 * s, 0.1 * s, -0.06, 0, DROP, 4.2, 5);
    tongue(b, 0.62 * s, 2.45 * s, 0, 0, 0, 0, DROP, 0);
  } else if (look === 'breath') {
    // No glow disc: it would hang over the statue's head and turn the grey stone orange.
    tongue(b, 0.24 * s, 1.15 * s, -0.12 * s, 0, 0.5, 0.1, LICK, 2.1, 6, 0.6 * s, PROFILE, -0.06 * s);
    tongue(b, 0.21 * s, 0.95 * s, 0.14 * s, 0.03 * s, -0.55, 0.05, LICK, 4.2, 6, 0.85 * s, PROFILE, 0.06 * s);
    tongue(b, 0.21 * s, 1.0 * s, 0, 0.12 * s, 0.1, 0.55, LICK, 5.3, 6, 0.65 * s);
    tongue(b, 0.21 * s, 0.9 * s, 0, -0.12 * s, -0.1, -0.55, LICK, 1.2, 6, 0.9 * s);
    tongue(b, 0.36 * s, 2.45 * s, 0, 0, 0, 0, MAIN, 0, 8, 0, BREATH_PROFILE, 0.1 * s);
  } else if (look === 'torch') {
    tongue(b, 0.36 * s, 1.15 * s, -0.24 * s, 0.05 * s, 0.34, 0.05, SIDE, 2.1, 5);
    tongue(b, 0.5 * s, 2.0 * s, 0.05 * s, 0, -0.05, 0, MAIN, 0, 6);
  } else if (look === 'candle') tongue(b, 0.62 * s, 2.0 * s, 0, 0, 0, 0, MAIN, 0, 4);
  else {
    tongue(b, 0.34 * s, 1.15 * s, -0.3 * s, 0.04 * s, 0.32, 0.05, SIDE, 2.1);
    tongue(b, 0.3 * s, 1.0 * s, 0.3 * s, -0.05 * s, -0.36, -0.05, SIDE, 4.2);
    tongue(b, 0.3 * s, 1.25 * s, 0.04 * s, -0.24 * s, 0, -0.3, SIDE, 5.3);
    tongue(b, 0.52 * s, 2.0 * s, 0, 0.02 * s, 0, 0, MAIN, 0);
  }
  if (look !== 'candle') {
    ember(b, 0.075 * s, -0.22 * s, 1.0 * s, 0.1 * s, 0.0, 2.2 * s);
    if (look !== 'torch') ember(b, 0.06 * s, 0.2 * s, 1.2 * s, -0.05 * s, 0.37, 2.0 * s);
    if (look !== 'torch') ember(b, 0.065 * s, 0.02 * s, 1.5 * s, 0.12 * s, 0.71, 2.4 * s);
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 4));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(b.sway, 1));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(b.ph, 1));
  g.setAttribute('aEmber', new THREE.Float32BufferAttribute(b.ember, 4));
  g.setAttribute('aHalo', new THREE.Float32BufferAttribute(b.halo, 3));
  // Generous bounds: sway, embers and the glow reach past the still shape.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2 * s, 0), 3 * s);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.8 * s, -0.2 * s, -1.8 * s), new THREE.Vector3(1.8 * s, (look === 'candle' ? 2.1 : 3.8) * s, 1.8 * s));
  g.userData.shared = true;
  geos.set(key, g);
  return g;
}

const VERT_HEAD = /* glsl */ `
attribute float aSway;
attribute float aPh;
attribute vec4 aEmber;
attribute vec3 aHalo;
uniform float uTime;
uniform float uMotion;
`;

const VERT_BEGIN = /* glsl */ `
vec3 transformed = vec3(position);
{
  vec4 wo = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    wo = instanceMatrix * wo;
  #endif
  wo = modelMatrix * wo;
  float seed = fract(sin(dot(wo.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  float tt = uTime * uMotion;
  float ph = aPh + seed;
  float w = aSway * aSway;
  // Tongues: sway grows toward the tip (two waves), the tip licks up and down.
  transformed.x += (sin(tt * 5.3 + ph) * 0.6 + sin(tt * 11.7 + ph * 1.3) * 0.3) * 0.16 * position.y * w * uMotion;
  transformed.z += cos(tt * 4.1 + ph * 0.7) * 0.1 * position.y * w * uMotion;
  transformed.y *= 1.0 + 0.14 * sin(tt * 8.7 + ph) * aSway * uMotion;
  // Embers: rise aSway, drift, shrink to nothing; none when motion is reduced.
  if (aEmber.w >= 0.0) {
    float life = uMotion > 0.5 ? fract(tt * 0.55 + aEmber.w + seed * 0.16) : 1.0;
    vec3 c = aEmber.xyz;
    c.y += life * aSway;
    c.x += sin(life * 6.0 + ph) * aSway * 0.18;
    transformed = c + (position - aEmber.xyz) * (1.0 - life);
  }
}
`;

const VERT_PROJECT = /* glsl */ `
#include <project_vertex>
if (aHalo.z > 0.5) {
  float glow = 1.0 + 0.08 * sin(uTime * uMotion * 6.0);
  #ifdef USE_INSTANCING
    glow *= smoothstep(0.0, 0.2, length(instanceMatrix[1].xyz)); // a flame drawn at size 0 (its wall sank, the fire is out) leaves no glow
  #endif
  mvPosition.xy += aHalo.xy * glow;
  gl_Position = projectionMatrix * mvPosition;
}
`;

let shared: THREE.MeshBasicMaterial | null = null;
let seeThrough: THREE.MeshBasicMaterial | null = null;

/** The one flame material (vertex colours with alpha, unlit, not tone mapped: the palette colours show as they are). */
export function flameMaterial(): THREE.MeshBasicMaterial {
  return (shared ??= makeFlameMaterial());
}

/** The same flame, see-through: for a piece that fades in front of the avatar (a plain clone() would lose the shader lines). */
export function fadedFlameMaterial(opacity: number): THREE.MeshBasicMaterial {
  seeThrough ??= makeFlameMaterial();
  seeThrough.opacity = opacity;
  return seeThrough;
}

function makeFlameMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = FLAME_UNIFORMS.uTime;
    sh.uniforms.uMotion = FLAME_UNIFORMS.uMotion;
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_BEGIN).replace('#include <project_vertex>', VERT_PROJECT);
  };
  m.customProgramCacheKey = () => 'chunky-flame-2';
  return m;
}

/** A ready flame mesh of size s (base at its origin): one draw call, animates itself, never merged, casts no shadow. */
export function flameMesh(s: number, look?: FlameLook): THREE.Mesh {
  const mesh = new THREE.Mesh(flameGeometry(s, look), flameMaterial());
  mesh.userData.dynamic = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  mesh.onBeforeRender = tick;
  return mesh;
}

/** An instanced flame of size s (crypt torches): instance matrices place and flicker it; the shader does the rest. */
export function flameInstanced(s: number, cap: number, look?: FlameLook): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(flameGeometry(s, look), flameMaterial(), Math.max(1, cap));
  mesh.castShadow = false;
  mesh.renderOrder = 2;
  mesh.onBeforeRender = tick;
  return mesh;
}
