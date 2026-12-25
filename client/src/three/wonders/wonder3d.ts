// WONDERS IN THE WORLD (24 Dec): draws the giant of a wild world (shared gen4/wonders.ts says which, where and whether it still stands).
// Two draw calls: one still mesh, one moving mesh whose vertex shader does every wheel, gear, wave, drop and puff by itself (the sky carp
// has a third small one: its moorings stay put while the ship swings). A far model takes over when a block is small on screen, on Low quality
// or far away. The land's own shader (withCut) gives it the cut-away round the avatar, the haze and the Midwinter snow. Draws only.
import * as THREE from 'three';
import { type RealmGrid, standingWonder, type Wonder, type WonderId } from '@pixel-hotel/shared';
import { activeQuality } from '../core/qualityStage3d.ts';
import { type CutUniforms, plainSeasonUniforms, withCut } from '../realm/realmChunks.ts';
import type { BoxNeeded } from '../realm/realmCull.ts';
import { buildKegWyrm } from './kegWyrm.ts';
import { buildCarpMoorings, buildSkyCarp, CARP_AT, CARP_POST } from './skyCarp.ts';
import { buildWaterClock } from './waterClock.ts';
import { Parts } from './wonderKit.ts';

/** Under this many CSS px a block (or this far away) the far model is drawn; back to the near one a little later (no flicker). A phone
 * zoomed all the way out has 19: that is the view that shows the whole giant, so it keeps the near model. */
export const WONDER_FAR_PX = 15;
export const WONDER_FAR = 34;
const BACK_AGAIN = 1.15;
const RECHECK_MS = 500;
/** The Midwinter cover lies thinner here than on the ground: a giant keeps its own colours. */
const SNOW_SHARE = 0.45;
/** How far a full sway goes (blocks), its speed and whether the wave runs along. */
const SWAY: Readonly<Record<WonderId, { amp: readonly [number, number, number]; speed: number }>> = {
  keg_wyrm: { amp: [0.34, 0.12, -0.26], speed: 0.8 },
  sky_carp: { amp: [0, 0.05, 0.75], speed: 1.25 },
  water_clock: { amp: [0.16, 0.05, 0.16], speed: 1.1 },
};

interface MoveUniforms {
  uWT: { value: number };
  uWAmp: { value: THREE.Vector3 };
  uWSpd: { value: number };
}

const MOVE_HEAD = `
attribute vec4 wMove;
attribute vec4 wAxis;
uniform float uWT;
uniform vec3 uWAmp;
uniform float uWSpd;
vec3 wTurn(vec3 p, vec3 k, float a) { float c = cos(a); float s = sin(a); return p * c + cross(k, p) * s + k * dot(k, p) * (1.0 - c); }
vec3 wPos(vec3 p) {
  if (wMove.w < 0.0) { float f = fract(-wMove.w * uWT + wAxis.w); return wMove.xyz + (p - wMove.xyz) * min(1.0, sin(3.14159 * f) * 1.6) + wAxis.xyz * f; }
  p = wMove.xyz + wTurn(p - wMove.xyz, wAxis.xyz, (wMove.w - 100.0) * uWT);
  return p + uWAmp * wAxis.w * sin(uWT * uWSpd - min(wAxis.w, 3.0) * 1.1) + uWAmp.zyx * vec3(0.4, 1.0, 0.4) * wAxis.w * cos(uWT * uWSpd * 0.61 - wAxis.w);
}`;
const movePos = '#include <begin_vertex>\ntransformed = wPos(transformed);';

/** The wonders' one look: vertex colours; the colour's alpha carries metal (1 plain .. 0.5 all metal) and glow (0.45 none .. 0 all). */
export function wonderMaterial(cut: CutUniforms, glow: { value: number }, snow: { value: number }, move: MoveUniforms | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  withCut(m, cut, 'roof');
  const base = m.onBeforeCompile.bind(m);
  m.customProgramCacheKey = () => `wonder:${move ? 1 : 0}`;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uWGlow = glow;
    sh.uniforms.uSnow = snow;
    if (move) {
      Object.assign(sh.uniforms, move);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>${MOVE_HEAD}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (wMove.w > 0.0) objectNormal = wTurn(objectNormal, wAxis.xyz, (wMove.w - 100.0) * uWT);')
        .replace('#include <begin_vertex>', movePos);
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWGlow;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  float wMetal = vColor.a > 0.47 ? clamp((1.0 - vColor.a) * 2.0, 0.0, 1.0) : 0.0;\n  float wGlow = vColor.a > 0.47 ? 0.0 : clamp(1.0 - vColor.a / 0.45, 0.0, 1.0);\n  roughnessFactor = mix(roughnessFactor, 0.38, wMetal);')
      // metal: a light band where a face leans half up, as from a bright sky, and a darker foot
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  { float band = 1.0 - smoothstep(0.0, 0.3, abs(vUp - 0.52)); reflectedLight.directDiffuse *= 1.0 + wMetal * (band * 0.75 - 0.12 * smoothstep(0.1, -0.7, vUp)); }')
      .replace('#include <opaque_fragment>', 'outgoingLight += vColor.rgb * wGlow * uWGlow;\n#include <opaque_fragment>');
  };
  return m;
}

const box = new THREE.Box3();

/** One mesh from a part buffer (null when it is empty). */
function meshOf(b: Parts['still'], mat: THREE.Material, depth: THREE.Material | null): THREE.Mesh | null {
  if (b.idx.length === 0) return null;
  const g = new THREE.BufferGeometry();
  const n = b.pos.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  const nrm = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nrm[i * 4 + k] = Math.round(b.nrm[i * 3 + k]! * 127);
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nrm, 4), 3, 0, true));
  const col = new Uint16Array(b.col.length);
  for (let i = 0; i < col.length; i++) col[i] = Math.round(Math.max(0, Math.min(1, b.col[i]!)) * 65535);
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  if (b.mv.length) {
    g.setAttribute('wMove', new THREE.BufferAttribute(new Float32Array(b.mv), 4));
    g.setAttribute('wAxis', new THREE.BufferAttribute(new Float32Array(b.ax), 4));
  }
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx), 1));
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false; // the wonder asks the land's own view test
  if (depth) m.customDepthMaterial = depth;
  return m;
}

export interface WonderModel {
  /** Origin = the landmark's origin. */
  group: THREE.Group;
  /** The part that swings as a whole (the ship). */
  swing: THREE.Object3D | null;
  tris: number;
  calls: number;
  parts: number;
  buildMs: number;
  dispose(): void;
}

/** Builds one wonder, near or far. */
export function buildWonder(id: WonderId, hi: boolean, still: THREE.Material, moving: THREE.Material, depth: THREE.Material | null): WonderModel {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = `wonder:${id}`;
  const meshes: THREE.Mesh[] = [];
  let parts = 0;
  const put = (d: Parts, to: THREE.Object3D): void => {
    parts += d.parts;
    for (const m of [meshOf(d.still, still, null), meshOf(d.moving, moving, depth)])
      if (m) {
        to.add(m);
        meshes.push(m);
      }
  };
  let swing: THREE.Object3D | null = null;
  const d = new Parts(hi);
  if (id === 'sky_carp') {
    buildSkyCarp(d);
    const moor = new Parts(hi);
    buildCarpMoorings(moor);
    const ship = new THREE.Group();
    ship.position.set(CARP_AT[0], CARP_AT[1], CARP_AT[2]);
    ship.rotation.y = Math.PI / 4;
    // the swing turns round the mooring post
    swing = new THREE.Group();
    swing.position.set(CARP_POST[0], CARP_POST[1], CARP_POST[2]);
    const inner = new THREE.Group();
    inner.position.set(-CARP_POST[0], -CARP_POST[1], -CARP_POST[2]);
    put(d, inner);
    swing.add(inner);
    ship.add(swing);
    put(moor, ship);
    group.add(ship);
  } else {
    if (id === 'keg_wyrm') buildKegWyrm(d);
    else buildWaterClock(d);
    put(d, group);
  }
  return {
    group,
    swing,
    parts,
    tris: meshes.reduce((n, m) => n + m.geometry.getIndex()!.count / 3, 0),
    calls: meshes.length,
    buildMs: performance.now() - t0,
    dispose: () => {
      for (const m of meshes) m.geometry.dispose();
      group.removeFromParent();
    },
  };
}

const plainCut = (): CutUniforms => ({ uCut: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3(0, 1, 0) }, uFeet: { value: 0 }, uR: { value: -1 }, uOpen: { value: 0 }, ...plainSeasonUniforms() });

/** The materials and clocks the wonders share. */
export function wonderLook(cut: CutUniforms = plainCut()) {
  const glow = { value: 0.5 };
  const snow = { value: 0 };
  const move: MoveUniforms = { uWT: { value: 0 }, uWAmp: { value: new THREE.Vector3() }, uWSpd: { value: 1 } };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, move);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${MOVE_HEAD}`).replace('#include <begin_vertex>', movePos);
  };
  const still = wonderMaterial(cut, glow, snow, null);
  const moving = wonderMaterial(cut, glow, snow, move);
  return {
    still,
    moving,
    depth,
    glow,
    snow,
    move,
    set(id: WonderId): void {
      move.uWAmp.value.set(...SWAY[id].amp);
      move.uWSpd.value = SWAY[id].speed;
    },
    dispose: () => [still, moving, depth].forEach((m) => m.dispose()),
  };
}

/** The ship swings a little round its mooring post. */
export function swingWonder(s: THREE.Object3D | null, t: number): void {
  s?.rotation.set(0.012 * Math.sin(t * 0.62), 0.02 * Math.sin(t * 0.37), 0.009 * Math.sin(t * 0.8 + 1));
}

/** Local boxes for the view test. */
/** The room a wonder takes round its origin (x0, y0, z0, x1, y1, z1), its movement in. */
export const BOUNDS: Readonly<Record<WonderId, readonly [number, number, number, number, number, number]>> = {
  keg_wyrm: [-7, -1, -4, 9, 18, 7],
  sky_carp: [-3.5, -1, -3.5, 12, 17, 12],
  water_clock: [-5, -2, -5, 7, 19, 7],
};

export interface WonderFrame {
  /** Seconds. */
  t: number;
  feet: { x: number; z: number };
  needs: BoxNeeded | null;
  /** 0 day .. 1 night. */
  dark: number;
  /** CSS px of one block (the camera). */
  px: number;
  /** Reduced motion: nothing moves. */
  still: boolean;
}

/** The land's wonder: follows the grid by itself (a new land, a dug landmark, leaving). */
export function createWonder3d(parent: THREE.Object3D, h: { grid(): RealmGrid | null; cut(): CutUniforms | null }) {
  let grid: RealmGrid | null = null;
  let look: ReturnType<typeof wonderLook> | null = null;
  let cutNow: CutUniforms | null = null;
  let at: Wonder | null = null;
  let near: WonderModel | null = null;
  let far: WonderModel | null = null;
  let isFar = false;
  let checked = -Infinity;
  const clear = (): void => {
    near?.dispose();
    far?.dispose();
    look?.dispose();
    near = far = look = null;
    at = null;
  };
  const model = (): WonderModel | null => (isFar ? far : near);
  return {
    update(f: WonderFrame): void {
      const g = h.grid();
      const cut = h.cut();
      if (g !== grid || cut !== cutNow) {
        clear();
        grid = g;
        cutNow = cut;
        checked = -Infinity;
      }
      if (!g || !cut) return;
      const now = performance.now();
      if (now - checked > RECHECK_MS) {
        checked = now;
        const w = standingWonder(g);
        if (w?.id !== at?.id) clear();
        at = w;
      }
      if (!at) return;
      const b = BOUNDS[at.id];
      box.min.set(at.at.x + b[0], at.at.y + b[1], at.at.z + b[2]);
      box.max.set(at.at.x + b[3], at.at.y + b[4], at.at.z + b[5]);
      const seen = !f.needs || f.needs(box, true);
      const away = Math.hypot(f.feet.x - at.at.x, f.feet.z - at.at.z);
      const k = isFar ? BACK_AGAIN : 1;
      isFar = activeQuality()?.tier === 'low' || f.px < WONDER_FAR_PX * k || away > WONDER_FAR / k;
      if (seen && !model()) {
        if (!look) look = wonderLook(cut);
        look.set(at.id);
        const m = buildWonder(at.id, !isFar, look.still, look.moving, look.depth);
        m.group.position.set(at.at.x, at.at.y, at.at.z);
        parent.add(m.group);
        if (isFar) far = m;
        else near = m;
      }
      if (near) near.group.visible = seen && !isFar;
      if (far) far.group.visible = seen && isFar;
      if (!seen || !look) return;
      look.snow.value = cut.uSnow.value * SNOW_SHARE;
      look.glow.value = 0.35 + 0.75 * f.dark;
      const t = f.still ? 0 : f.t;
      look.move.uWT.value = t;
      swingWonder(model()!.swing, t);
    },
    /** ?stats / e2e. */
    stats() {
      const m = model();
      return { id: at?.id ?? null, at: at?.at ?? null, far: isFar, shown: m?.group.visible ?? false, tris: m?.tris ?? 0, calls: m?.calls ?? 0, parts: m?.parts ?? 0, buildMs: m?.buildMs ?? 0 };
    },
    dispose: clear,
  };
}
