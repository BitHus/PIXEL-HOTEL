// DOORS D1 (docs/PLAN-DOORS-14DEC.md section 5): the LIGHT MATS of a room, drawn. In front of every Inn door and the front door (tavern,
// own suite) a soft fan of light lies on the floor in the colour of the place behind (doorLanguage.ts DOOR_GLOW) and three chevrons point
// at the doorway, lighting one after another toward it (chevronGlow). All mats of a room are ONE mesh with ONE shared unlit material (one
// draw call a room); the wave is three uniforms set before each draw. Never a pick target (raycast off): door intent is unchanged.
import * as THREE from 'three';
import { doorX, doorY, doorZoneRect, innDoorSpots, isParkRoom, parkGateRect, type Rect, type Room } from '@pixel-hotel/shared';
import { hex, reducedMotion, U } from '../kit.ts';
import { WALL_FACE } from './itemPose.ts';
import { parkOn } from '../square/parkFlag.ts';
import { chevronGlow, DOOR_GLOW, type DoorKey, type DoorPlace, doorPlace, frontPlace, MAT_CHEVRONS } from './doorLanguage.ts';

/** Height of the mat over the floor (above the plank / stone mats under it, under every foot). */
export const MAT_Y = 0.045;
/** DOORS 18 DEC (day look): how much of the fan also COVERS the floor (0 = pure added light, which a sunny floor swallows; a little cover
 *  tints a bright floor warm by day and stays light at night). */
export const FAN_COVER = 0.4;
/** How far a chevron's colour goes to white (less = a deeper, more readable colour on a bright floor). */
export const TIP_WHITE = 0.06;
/** The soft dark rim under each chevron (its share of the mat colour, its opacity): the shape reads on a sunny stone square. */
export const RIM_SHADE = 0.3;
export const RIM_ALPHA = 0.55;
/** DOORS D5 rune ring: runes round the plate. */
export const RING_RUNES = 7;

/** One mat in its own frame: x across the doorway, z out into the room (the doorway line at z 0), all in units. */
export interface MatSpec {
  /** Width of the doorway. */
  w: number;
  /** How far the fan of light reaches into the room. */
  depth: number;
  /** Middle of the chevron row from the doorway (the farthest chevron ends near here + spacing). */
  chevronStart: number;
  chevronGap: number;
  color: THREE.Color;
  /** Share of the fan's light (default 1). The tavern's pale boards take half: more turned them lime (24 Dec). */
  fan?: number;
  /** How big the chevrons are (default 1; a road seen from afar takes more). */
  size?: number;
}

/**
 * Pure (no GPU): the triangles of one mat in its frame. Per vertex: position, colour (rgb), alpha, idx (-1 = the fan, 0.. = chevron i,
 * 0 next to the door). The fan is a half ellipse from the doorway; each chevron is a V whose tip points at the doorway (lower z).
 */
export function matTriangles(s: MatSpec): { pos: number[]; col: number[]; alpha: number[]; idx: number[] } {
  const pos: number[] = [];
  const col: number[] = [];
  const alpha: number[] = [];
  const idx: number[] = [];
  const white = new THREE.Color(1, 1, 1);
  const tip = s.color.clone().lerp(white, TIP_WHITE);
  const rim = s.color.clone().multiplyScalar(RIM_SHADE);
  const put = (x: number, z: number, c: THREE.Color, a: number, i: number): void => {
    pos.push(x, 0, z);
    col.push(c.r, c.g, c.b);
    alpha.push(i < 0 ? a * (s.fan ?? 1) : a);
    idx.push(i);
  };
  // The fan: bright along the doorway, still warm two thirds out, gone at the rim (an inner half ellipse and a ring round it).
  const rx = s.w / 2 + 0.25;
  const seg = 12;
  const MID = 0.62;
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI;
    const a1 = ((k + 1) / seg) * Math.PI;
    const at = (a: number, f: number): [number, number] => [Math.cos(a) * rx * f, Math.sin(a) * s.depth * f];
    const [m0x, m0z] = at(a0, MID);
    const [m1x, m1z] = at(a1, MID);
    const [o0x, o0z] = at(a0, 1);
    const [o1x, o1z] = at(a1, 1);
    put(0, 0.02, s.color, 0.9, -1);
    put(m1x, m1z, s.color, 0.55, -1);
    put(m0x, m0z, s.color, 0.55, -1);
    put(m0x, m0z, s.color, 0.55, -1);
    put(m1x, m1z, s.color, 0.55, -1);
    put(o1x, o1z, s.color, 0, -1);
    put(m0x, m0z, s.color, 0.55, -1);
    put(o1x, o1z, s.color, 0, -1);
    put(o0x, o0z, s.color, 0, -1);
  }
  // A brighter band right at the doorway (light falling out of it).
  const bw = s.w / 2 - 0.1;
  put(-bw, 0, s.color, 0.8, -1);
  put(-bw, 0.22, s.color, 0, -1);
  put(bw, 0, s.color, 0.8, -1);
  put(bw, 0, s.color, 0.8, -1);
  put(-bw, 0.22, s.color, 0, -1);
  put(bw, 0.22, s.color, 0, -1);
  // The chevrons: two arms each, tip toward the doorway.
  const size = s.size ?? 1;
  const arm = Math.min(0.3 * size, s.w / 2 - 0.25);
  const rise = 0.17 * size;
  const th = 0.1 * size;
  for (let i = 0; i < MAT_CHEVRONS; i++) {
    const zc = s.chevronStart + i * s.chevronGap;
    // The rim first (drawn under the chevron): the same V a little wider and longer, dark, half see-through.
    for (const side of [-1, 1]) {
      const ax = side * (arm + 0.045);
      const az = zc - 0.035 + rise + 0.02;
      put(0, zc - 0.035, rim, RIM_ALPHA, i);
      put(ax, az, rim, RIM_ALPHA, i);
      put(0, zc + th + 0.035, rim, RIM_ALPHA, i);
      put(0, zc + th + 0.035, rim, RIM_ALPHA, i);
      put(ax, az, rim, RIM_ALPHA, i);
      put(ax, az + th + 0.05, rim, RIM_ALPHA, i);
    }
    for (const side of [-1, 1]) {
      // A quad from the tip (0, zc) to the arm end (side * arm, zc + rise), th thick along z.
      const ax = side * arm;
      const az = zc + rise;
      put(0, zc, tip, 1, i);
      put(ax, az, tip, 1, i);
      put(0, zc + th, tip, 1, i);
      put(0, zc + th, tip, 1, i);
      put(ax, az, tip, 1, i);
      put(ax, az + th, tip, 1, i);
    }
  }
  return { pos, col, alpha, idx };
}

/**
 * DOORS D5 RUNE RING (PLAN-DOORS-14DEC 3 nr 5): a round glowing plate (w = its diameter) and RING_RUNES small rune diamonds round its rim
 * that light in turn (rune k follows wave k % 3, so the light runs round the ring). Same vertex layout as matTriangles; centred on (0, 0).
 */
export function ringTriangles(s: MatSpec): { pos: number[]; col: number[]; alpha: number[]; idx: number[] } {
  const pos: number[] = [];
  const col: number[] = [];
  const alpha: number[] = [];
  const idx: number[] = [];
  const tip = s.color.clone().lerp(new THREE.Color(1, 1, 1), TIP_WHITE);
  const rim = s.color.clone().multiplyScalar(RIM_SHADE);
  const put = (x: number, z: number, c: THREE.Color, a: number, i: number): void => {
    pos.push(x, 0, z);
    col.push(c.r, c.g, c.b);
    alpha.push(a);
    idx.push(i);
  };
  const r = s.w / 2;
  const seg = 16;
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2;
    const a1 = ((k + 1) / seg) * Math.PI * 2;
    put(0, 0, s.color, 0.85, -1);
    put(Math.cos(a1) * r, Math.sin(a1) * r, s.color, 0, -1);
    put(Math.cos(a0) * r, Math.sin(a0) * r, s.color, 0, -1);
  }
  const rr = r * 0.74;
  for (let k = 0; k < RING_RUNES; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / RING_RUNES) * Math.PI * 2;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    const cx = ux * rr;
    const cz = uz * rr;
    // A diamond, long along the rim: a dark rim under it first, then the rune.
    for (const [c, al, grow] of [[rim, RIM_ALPHA, 0.035], [tip, 1, 0]] as const) {
      const L = 0.11 + grow;
      const W = 0.05 + grow;
      const p: [number, number][] = [
        [cx - uz * L, cz + ux * L],
        [cx + ux * W, cz + uz * W],
        [cx + uz * L, cz - ux * L],
        [cx - ux * W, cz - uz * W],
      ];
      for (const q of [0, 1, 2, 0, 2, 3]) put(p[q]![0], p[q]![1], c, al, k % MAT_CHEVRONS);
    }
  }
  return { pos, col, alpha, idx };
}

// One unlit see-through material for every mat (shared, never disposed with a room). uWave = the glow of chevron 0..2; uFan = the fan's breath.
const uniforms = { uWave: { value: [1, 1, 1] }, uFan: { value: 1 } };
let shared: THREE.ShaderMaterial | null = null;
function matMaterial(): THREE.ShaderMaterial {
  shared ??= new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    // Premultiplied blend (ONE, ONE_MINUS_SRC_ALPHA): the fan writes alpha 0 = light that ADDS to the floor (reads as light at night, a warm
    // sheen by day); a chevron writes its alpha = an ordinary see-through cover, so it keeps its own colour over any mat under it.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 aColor; attribute float aAlpha; attribute float aIdx;
      varying vec3 vColor; varying float vAlpha; varying float vCover;
      uniform float uWave[3]; uniform float uFan;
      void main() {
        vColor = aColor;
        vCover = aIdx < -0.5 ? ${FAN_COVER.toFixed(2)} : 1.0;
        float g = aIdx < -0.5 ? uFan : (aIdx < 0.5 ? uWave[0] : (aIdx < 1.5 ? uWave[1] : uWave[2]));
        vAlpha = aAlpha * g;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha; varying float vCover;
      void main() {
        gl_FragColor = vec4(vColor, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * vAlpha, vAlpha * vCover);
      }`,
  });
  return shared;
}

/** Sets the wave for this frame (called right before a mat mesh draws; cheap, same numbers for every mat). */
function setWave(): void {
  const t = performance.now() / 1000;
  const reduced = reducedMotion();
  for (let i = 0; i < MAT_CHEVRONS; i++) uniforms.uWave.value[i] = chevronGlow(i, t, reduced);
  uniforms.uFan.value = reduced ? 1 : 0.85 + 0.15 * Math.sin((t * Math.PI * 2) / 2.4);
}

/** One mat placed in the world. */
export interface DoorMat {
  key: DoorKey | 'town';
  spec: MatSpec;
  /** 'ring' = the D5 rune ring (ringTriangles, centred on x, z); default the light mat. */
  shape?: 'mat' | 'ring';
  /** Height of the ground under it (units; the realm's block tops); the mat lies MAT_Y over it. Default 0 (a room floor). */
  ground?: number;
  /** Where the doorway line's middle is (units) and the yaw that turns the mat's +z into the room. */
  x: number;
  z: number;
  yaw: number;
}

const CANDLE = new THREE.Color('#ffa64d');

/** The mats of a room: every Inn door, plus the front door where it leads somewhere (frontMatOn). */
export function roomMats(room: Room): DoorMat[] {
  const out: DoorMat[] = [];
  const spec = (key: DoorKey, w: number, depth: number, start: number, gap: number): MatSpec => ({
    w,
    depth,
    chevronStart: start,
    chevronGap: gap,
    color: new THREE.Color(hex(DOOR_GLOW[doorPlace(key, room.kind)])),
  });
  for (const d of innDoorSpots(room)) {
    const w = (d.w * 32) / U;
    if (d.side === 'west') out.push({ key: d.id, spec: spec(d.id, w, 1.25, 0.22, 0.28), x: d.spot.x / U + WALL_FACE, z: (d.spot.y + d.spot.h / 2) / U, yaw: Math.PI / 2 });
    else out.push({ key: d.id, spec: spec(d.id, w, 1.25, 0.22, 0.28), x: (d.spot.x + d.spot.w / 2) / U, z: d.spot.y / U + WALL_FACE, yaw: 0 });
  }
  // DOORS D5 / D9: the great hall's door and the park's gate light too (back out onto the square).
  const front = frontPlace(room, room.kind === 'lakeside' && parkOn());
  if (front && isParkRoom(room)) {
    // The park's gate stands in the east: the mat's +z turns west, into the park.
    const g = parkGateRect(room);
    const s = spec('front', g.h / U, 1.8, 0.3, 0.38);
    // Out of doors no fan of yellow light on the path: only the pale arrows that point out.
    s.color = new THREE.Color(hex('cream'));
    s.fan = 0;
    out.push({ key: 'front', spec: s, x: (g.x + g.w) / U, z: (g.y + g.h / 2) / U, yaw: -Math.PI / 2 });
  } else if (front) {
    const zone = doorZoneRect(room);
    // The front doorway is the room's bottom edge: the mat's +z turns up into the room (yaw PI).
    const s = spec('front', zone.w / U, 1.8, 0.3, 0.38);
    s.color = new THREE.Color(hex(DOOR_GLOW[front]));
    out.push({ key: 'front', spec: s, x: doorX(room) / U, z: doorY(room) / U, yaw: Math.PI });
  }
  if (room.kind === 'shop' || room.kind === 'cellar') for (const m of out) Object.assign(m.spec, { fan: 0.45, color: m.spec.color.lerp(CANDLE, 0.6) });
  return out;
}

/** One mesh with every mat of the room (null = the room has none). */
export function buildDoorMats(room: Room): THREE.Mesh | null {
  return matsMesh(roomMats(room));
}

/**
 * A mat on a doorstep rectangle (px) of an outdoor place (the castle square's doors): the doorway is the rectangle's top edge ('up': a facade
 * to the north) or its bottom edge ('down': an arch at the south). Its light is the colour of `place`.
 */
export function stepMat(place: DoorPlace, r: Rect, edge: 'up' | 'down'): DoorMat {
  const w = r.w / U;
  const spec: MatSpec = { w, depth: 1.35, chevronStart: 0.25, chevronGap: 0.3, color: new THREE.Color(hex(DOOR_GLOW[place])) };
  return edge === 'up'
    ? { key: 'town', spec, x: (r.x + r.w / 2) / U, z: r.y / U, yaw: 0 }
    : { key: 'town', spec, x: (r.x + r.w / 2) / U, z: (r.y + r.h) / U, yaw: Math.PI };
}

/**
 * A way out by road (26 Dec: the roads to the park, the fair, the beach and your land had no sign on the ground): the same three chevrons,
 * bigger, straw yellow (they must read on snow, sand and paving) and without the fan of light (nothing shines out of a road), pointing off the edge the road leaves by.
 */
export function roadMat(r: Rect, edge: 'up' | 'down' | 'left' | 'right', ground = 0): DoorMat {
  const side = edge === 'left' || edge === 'right';
  const spec: MatSpec = { w: (side ? r.h : r.w) / U, depth: 1.8, chevronStart: 0.3, chevronGap: 0.58, color: new THREE.Color(hex('butter')), fan: 0, size: 1.8 };
  const [mx, mz] = [(r.x + r.w / 2) / U, (r.y + r.h / 2) / U];
  const at = { up: [mx, r.y / U, 0], down: [mx, (r.y + r.h) / U, Math.PI], left: [r.x / U, mz, Math.PI / 2], right: [(r.x + r.w) / U, mz, -Math.PI / 2] }[edge] as [number, number, number];
  return { key: 'town', spec, ground, x: at[0], z: at[1], yaw: at[2] };
}

/** One mesh (one draw call) with these mats, null for none. */
export function matsMesh(mats: readonly DoorMat[]): THREE.Mesh | null {
  if (mats.length === 0) return null;
  const pos: number[] = [];
  const col: number[] = [];
  const alpha: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  for (const m of mats) {
    const t = m.shape === 'ring' ? ringTriangles(m.spec) : matTriangles(m.spec);
    const c = Math.cos(m.yaw);
    const s = Math.sin(m.yaw);
    const y = (m.ground ?? 0) + MAT_Y;
    for (let k = 0; k < t.pos.length; k += 3) {
      v.set(t.pos[k]!, 0, t.pos[k + 2]!);
      // Rotation about y: x' = x cos + z sin, z' = -x sin + z cos.
      pos.push(m.x + v.x * c + v.z * s, y, m.z - v.x * s + v.z * c);
    }
    col.push(...t.col);
    alpha.push(...t.alpha);
    idx.push(...t.idx);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1));
  g.setAttribute('aIdx', new THREE.Float32BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, matMaterial());
  mesh.name = 'door-mats';
  mesh.userData.onFloor = true; // roomView applyVisibility: never hidden with a cut-away wall
  mesh.renderOrder = 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.onBeforeRender = setWave;
  return mesh;
}
