// L2e S3 THE OLD ONE (look only; the big catch, bigCatch3d.ts). An original huge old pond fish: a long dark back with a moss streak and
// barnacles, a tall swept sail fin with two old notches torn out of it, a forked tail that sweeps, small amber eyes that glow. While the
// big catch is RISING and you are in the park it circles the PIER END (oldOnePath.ts): the fin cuts the surface, the back rolls up and
// dips, wake rings spread behind it and foam breaks where it surfaces, under the deck it dives; a hard shared pull makes it ride higher,
// thrash and slap its tail. LANDED = a leap out of the water to just in front of the pier end with a big splash, then it sinks away.
// GONE = it sinks.
// Cost: 3 draw calls (body+fins merged with vertex colours, eyes, wake rings as ONE additive instanced mesh), about 1.3k triangles,
// no shadow casting; the group is in the scene only while it is shown. Reduced motion: it holds still at one point on the ring, no
// rings, no splashes, no leap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { WATER_Y } from './lakeScene.ts';
import { OLD_ONE_LANDING, OLD_ONE_LEAP_S, oldOneAt, oldOneLeap, oldOneRise } from './oldOnePath.ts';

export type OldOnePhase = 'filling' | 'rising' | 'landed' | 'gone' | null;

export interface OldOneState {
  /** The player is in the park (the lakeside room, no run). */
  inPark: boolean;
  phase: OldOnePhase;
  /** The shared bar 0..1. */
  pull: number;
  reduced: boolean;
}

export interface OldOne3d {
  readonly group: THREE.Group;
  /** Per frame: dt and t in seconds. */
  update(dt: number, t: number, s: OldOneState): void;
  /** True while it is drawn (tests, e2e). */
  readonly shown: boolean;
  dispose(): void;
}

export interface OldOneDeps {
  scene: THREE.Object3D;
  /** Foam at a water point (the particle kit's 'foam'); n particles. */
  splash(x: number, y: number, z: number, n: number): void;
  /** The splash sound (leap out, fall back). */
  sound?(): void;
}

// ---------------------------------------------------------------- the model (built along +x = the head, y up, centre at the spine)
const col = (n: PaletteName): THREE.Color => new THREE.Color(hex(n));

function painted(g: THREE.BufferGeometry, c: THREE.Color, m: THREE.Matrix4): THREE.BufferGeometry {
  const geo = (g.index ? g.toNonIndexed() : g).applyMatrix4(m);
  g.dispose();
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  const n = geo.attributes.position!.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}
const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** A flat fin from an outline (x, y), `t` thick, centred on z. */
function fin(pts: readonly (readonly [number, number])[], t: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t * 0.4, bevelSize: t * 0.5, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -t / 2);
  return g;
}

/** The sail fin: tall, swept back, two notches torn out of the back edge (an OLD fish). */
const SAIL: readonly (readonly [number, number])[] = [
  [0.62, 0], [0.42, 0.22], [0.2, 0.5], [0.02, 0.74], [-0.1, 0.84], [-0.16, 0.7], [-0.24, 0.72], [-0.3, 0.56], [-0.42, 0.5], [-0.46, 0.4],
  [-0.56, 0.34], [-0.68, 0.16], [-0.8, 0],
];
/** The forked tail (built at the origin, swept on its own). */
const TAIL: readonly (readonly [number, number])[] = [
  [0.1, 0.12], [-0.3, 0.5], [-0.62, 0.66], [-0.5, 0.3], [-0.38, 0], [-0.5, -0.3], [-0.62, -0.62], [-0.3, -0.46], [0.1, -0.12],
];

function bodyGeo(): THREE.BufferGeometry {
  // r2 (critique: a black blob on deep blue water): a mossy deep GREEN back reads against the blue, the fins stay blue-black
  const night = col('night');
  const ink = col('ink');
  const pine = col('pine');
  const forest = col('forest');
  const moss = col('green');
  const slate = col('slate');
  const parts: THREE.BufferGeometry[] = [
    // the long back (most of it rides under the water) and the blunt old head
    painted(new THREE.IcosahedronGeometry(1, 2), forest, at(0, 0, 0, 1.35, 0.4, 0.52)),
    painted(new THREE.IcosahedronGeometry(1, 1), pine, at(1.02, 0.02, 0, 0.5, 0.36, 0.46)),
    // the moss streak along the spine (the light catches it from the top-left) and a darker tail stock
    painted(new THREE.IcosahedronGeometry(1, 1), moss, at(0.1, 0.27, -0.04, 1.05, 0.14, 0.26)),
    painted(new THREE.IcosahedronGeometry(1, 1), col('lime'), at(0.45, 0.35, -0.1, 0.36, 0.05, 0.1)),
    painted(new THREE.IcosahedronGeometry(1, 1), pine, at(-1.2, 0, 0, 0.42, 0.24, 0.26)),
    // the jaw line and the old barbels hanging from it
    painted(new THREE.BoxGeometry(0.42, 0.05, 0.6), ink, at(1.2, -0.1, 0, 1, 1, 1, 0, 0, -0.15)),
    painted(new THREE.CylinderGeometry(0.025, 0.012, 0.5, 4), slate, at(1.32, -0.28, 0.2, 1, 1, 1, 0.5, 0, -0.5)),
    painted(new THREE.CylinderGeometry(0.025, 0.012, 0.5, 4), slate, at(1.32, -0.28, -0.2, 1, 1, 1, -0.5, 0, -0.5)),
    // the sail and its rays, the side fins
    painted(fin(SAIL, 0.07), night, at(-0.05, 0.28, 0)),
    painted(new THREE.BoxGeometry(0.03, 0.62, 0.1), slate, at(-0.04, 0.6, 0, 1, 1, 1, 0, 0, 0.55)),
    painted(new THREE.BoxGeometry(0.03, 0.42, 0.1), slate, at(-0.34, 0.5, 0, 1, 1, 1, 0, 0, 0.75)),
    painted(fin([[0.2, 0], [-0.3, 0.12], [-0.42, -0.04], [0, -0.06]], 0.05), ink, at(0.6, -0.12, 0.46, 1, 1, 1, -0.5, 0.35, 0)),
    painted(fin([[0.2, 0], [-0.3, 0.12], [-0.42, -0.04], [0, -0.06]], 0.05), ink, at(0.6, -0.12, -0.46, 1, 1, 1, 0.5, -0.35, 0)),
  ];
  // barnacles and pale scars on the back (sand, silver, a lime moss tuft)
  const spots: [number, number, number, number, PaletteName][] = [
    [0.55, 0.3, 0.16, 0.06, 'sand'], [0.32, 0.33, -0.16, 0.05, 'silver'], [-0.42, 0.25, 0.2, 0.055, 'sand'], [-0.6, 0.22, -0.18, 0.05, 'lime'],
    [0.82, 0.24, 0.1, 0.045, 'silver'], [-0.2, 0.32, 0.06, 0.04, 'lime'],
  ];
  for (const [x, y, z, r, c] of spots) parts.push(painted(new THREE.IcosahedronGeometry(r, 0), col(c), at(x, y, z, 1, 0.6, 1)));
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  g.computeBoundingSphere();
  return g;
}

/** Ring count of the wake (the last instance is the foam collar around the back). */
const RINGS = 6;
const RING_LIFE_S = 2.4;
const RING_EVERY_S = 0.55;
const SINK_S = 1.6;
/** r2: the model a little smaller so it fits its ring round the rowboat (still about two people long). */
const FISH_SCALE = 0.85;

export function createOldOne3d(d: OldOneDeps): OldOne3d {
  const group = new THREE.Group();
  group.name = 'old-one';
  const fish = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  const body = new THREE.Mesh(bodyGeo(), bodyMat);
  // the forked tail stands upright like the sail (the XY plane); it sweeps about y at the tail stock
  const tailGeo = painted(fin(TAIL, 0.06), col('night'), new THREE.Matrix4());
  const tailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const tail = new THREE.Mesh(tailGeo, tailMat);
  tail.position.set(-1.45, 0.02, 0);
  const eyeMat = new THREE.MeshStandardMaterial({ color: hex('gold'), emissive: new THREE.Color(hex('gold')), emissiveIntensity: 1.1, roughness: 0.3 });
  const eyeGeo = mergeGeometries([new THREE.IcosahedronGeometry(0.07, 1).translate(1.24, 0.14, 0.27), new THREE.IcosahedronGeometry(0.07, 1).translate(1.24, 0.14, -0.27)])!;
  const eyes = new THREE.Mesh(eyeGeo, eyeMat);
  fish.add(body, tail, eyes);
  fish.scale.setScalar(FISH_SCALE);
  for (const m of [body, tail, eyes]) {
    m.castShadow = false;
    m.receiveShadow = false;
  }
  // the wake: flat additive rings (colour = brightness, so black = gone); the last one is the foam collar where the back breaks the water
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringGeo = new THREE.RingGeometry(0.78, 1, 28).rotateX(-Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, RINGS + 1);
  rings.frustumCulled = false;
  rings.renderOrder = 2;
  const ringT: number[] = Array.from({ length: RINGS }, () => -1e9);
  const ringAt: { x: number; z: number }[] = Array.from({ length: RINGS }, () => ({ x: 0, z: 0 }));
  let nextRing = 0;
  let ringClock = 0;
  group.add(fish, rings);

  type Mode = 'away' | 'swim' | 'leap' | 'sink';
  let mode: Mode = 'away';
  let since = 0;
  let leapFrom = { x: 0, z: 0, yaw: 0 };
  let sinkFrom = 0;
  let lastSurf = 0;
  let pitchNow = 0;
  let slapAt = 0;
  let pullSmooth = 0;
  let inScene = false;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);

  const attach = (on: boolean): void => {
    if (on === inScene) return;
    inScene = on;
    if (on) d.scene.add(group);
    else d.scene.remove(group);
  };
  const setRing = (i: number, x: number, z: number, s: number, sx: number, yaw: number, bright: number): void => {
    q.setFromAxisAngle(up, yaw);
    m4.compose(v.set(x, WATER_Y + 0.015, z), q, sc.set(s * sx, 1, s));
    rings.setMatrixAt(i, m4);
    rings.setColorAt(i, c.setRGB(bright * 0.85, bright * 0.95, bright));
  };
  const clearRings = (): void => {
    for (let i = 0; i <= RINGS; i++) setRing(i, 0, 0, 0.001, 1, 0, 0);
    ringT.fill(-1e9);
    rings.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
  };

  function pose(x: number, z: number, yaw: number, y: number, pitch: number, roll: number): void {
    fish.position.set(x, y, z);
    fish.rotation.set(roll, yaw, pitch, 'YZX');
  }

  return {
    group,
    get shown() {
      return inScene;
    },
    update(dt, t, s) {
      const want = s.inPark && s.phase === 'rising';
      if (!s.inPark) {
        mode = 'away';
        attach(false);
        return;
      }
      if (want && (mode === 'away' || mode === 'sink')) {
        mode = 'swim';
        since = t;
        clearRings();
      } else if (!want && mode === 'swim') {
        if (s.phase === 'landed' && !s.reduced) {
          const p = oldOneAt(t, pullSmooth);
          leapFrom = { x: p.x, z: p.z, yaw: p.yaw };
          mode = 'leap';
          since = t;
          d.splash(p.x, WATER_Y + 0.05, p.z, 18);
          d.sound?.();
        } else {
          mode = 'sink';
          sinkFrom = t;
        }
      }
      if (mode === 'away') {
        attach(false);
        return;
      }
      attach(true);
      pullSmooth += (Math.max(0, Math.min(1, s.pull)) - pullSmooth) * Math.min(1, dt * 1.5);
      const tt = s.reduced ? 0 : t;
      let fx = 0;
      let fz = 0;
      let surfNow = 0;
      let diveNow = 0;
      if (mode === 'swim' || mode === 'sink') {
        const p = oldOneAt(tt, s.reduced ? 0 : pullSmooth);
        const rise = s.reduced ? 1 : oldOneRise(t, since);
        const sink = mode === 'sink' ? Math.min(1, (t - sinkFrom) / SINK_S) : 0;
        const surf = s.reduced ? 0.8 : p.surf;
        // surf 0 = only the fin cuts the water; 1 = the back rides out; rise / sink take all of it under
        // r3: under the pier deck it dives (the fin top goes under the water: only its shadow passes beneath the people)
        diveNow = p.dive;
        const y = WATER_Y - 1.7 + (0.95 + 0.75 * surf) * rise * (1 - sink) - 0.8 * p.dive;
        const sway = s.reduced ? 0 : Math.sin(t * 2.2) * 0.05;
        // r2: the nose follows the rise and dip (rate per second, eased and capped: no more standing on its tail)
        const rate = dt > 0 ? (surf - lastSurf) / dt : 0;
        pitchNow += (Math.max(-0.22, Math.min(0.22, rate * 0.35)) - pitchNow) * Math.min(1, dt * 4);
        pose(p.x, p.z, p.yaw + sway * (1 + p.thrash), y, s.reduced ? 0 : pitchNow, s.reduced ? 0 : Math.sin(t * (0.9 + p.thrash * 2)) * (0.05 + 0.08 * p.thrash));
        tail.rotation.y = s.reduced ? 0.15 : Math.sin(t * (3.1 + 5 * p.thrash)) * (0.45 + 0.15 * p.thrash);
        // a hard pull: it fights, the tail slaps the water
        if (!s.reduced && mode === 'swim' && p.thrash > 0.55 && surf > 0.4 && p.dive < 0.3 && t - slapAt > 1.1 - 0.5 * p.thrash) {
          slapAt = t;
          d.splash(p.x - Math.cos(p.yaw) * 1.3 * FISH_SCALE, WATER_Y + 0.05, p.z + Math.sin(p.yaw) * 1.3 * FISH_SCALE, 4);
        }
        fx = p.x;
        fz = p.z;
        surfNow = surf * rise * (1 - sink);
        // foam as the back breaks the water, a tail slap as it dips
        if (!s.reduced && mode === 'swim' && p.dive < 0.3) {
          if (lastSurf < 0.7 && surf >= 0.7) d.splash(p.x + Math.cos(p.yaw) * 0.9, WATER_Y + 0.05, p.z - Math.sin(p.yaw) * 0.9, 7);
          if (lastSurf > 0.3 && surf <= 0.3) d.splash(p.x - Math.cos(p.yaw) * 1.3, WATER_Y + 0.05, p.z + Math.sin(p.yaw) * 1.3, 5);
        }
        lastSurf = surf;
        if (mode === 'sink' && sink >= 1) {
          mode = 'away';
          clearRings();
          attach(false);
          return;
        }
      } else if (mode === 'leap') {
        const k = (t - since) / OLD_ONE_LEAP_S;
        const to = OLD_ONE_LANDING;
        const l = oldOneLeap(k);
        const x = leapFrom.x + (to.x - leapFrom.x) * l.along;
        const z = leapFrom.z + (to.z - leapFrom.z) * l.along;
        const yaw = Math.atan2(-(to.z - leapFrom.z), to.x - leapFrom.x);
        pose(x, z, yaw, WATER_Y + 0.1 + l.up, l.pitch, Math.sin(k * Math.PI) * 0.25);
        tail.rotation.y = Math.sin(t * 9) * 0.6;
        fx = x;
        fz = z;
        surfNow = 0;
        if (k >= 1) {
          d.splash(x, WATER_Y + 0.05, z, 24);
          d.sound?.();
          // fall back in: rings burst out at once, then it sinks away
          for (let i = 0; i < 3; i++) {
            ringT[nextRing] = t - i * 0.25;
            ringAt[nextRing] = { x, z };
            nextRing = (nextRing + 1) % RINGS;
          }
          mode = 'sink';
          sinkFrom = t - SINK_S * 0.6;
          lastSurf = 0;
        }
      }
      // the wake rings (none under reduced motion)
      if (!s.reduced) {
        ringClock += dt;
        if (mode === 'swim' && diveNow < 0.4 && ringClock >= RING_EVERY_S) {
          ringClock = 0;
          ringT[nextRing] = t;
          ringAt[nextRing] = { x: fx, z: fz };
          nextRing = (nextRing + 1) % RINGS;
        }
        for (let i = 0; i < RINGS; i++) {
          const k = (t - ringT[i]!) / RING_LIFE_S;
          if (k < 0 || k > 1) setRing(i, 0, 0, 0.001, 1, 0, 0);
          else setRing(i, ringAt[i]!.x, ringAt[i]!.z, 0.35 + 1.25 * k, 1, 0, 0.5 * (1 - k) * (1 - k));
        }
      } else for (let i = 0; i < RINGS; i++) setRing(i, 0, 0, 0.001, 1, 0, 0);
      // the foam collar hugs the back where it breaks the surface (long along the heading)
      setRing(RINGS, fish.position.x, fish.position.z, 0.55 + 0.35 * surfNow, 2.2, fish.rotation.y, 0.4 * surfNow);
      rings.instanceMatrix.needsUpdate = true;
      if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    },
    dispose() {
      attach(false);
      body.geometry.dispose();
      tail.geometry.dispose();
      eyes.geometry.dispose();
      ringGeo.dispose();
      bodyMat.dispose();
      tailMat.dispose();
      eyeMat.dispose();
      ringMat.dispose();
      rings.dispose();
    },
  };
}
