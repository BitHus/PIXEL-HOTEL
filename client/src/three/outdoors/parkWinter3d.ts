// MIDWINTER IN THE TOWN PARK (ROADMAP R21-PW-7 / MW13-3, 23 Dec): the lakeside under snow while the season look runs (the same check as the
// woodland's road: woods/woodsSeason.ts woodsDress; ?season=midwinter shows it any day). Everything here is a look: no rule, no save, nothing
// blocks a walk or a cast. What it does: snow lies on every top face (shader on the pieces that are there already: 0 extra draw calls), an
// ice shelf along the shore (the pond itself stays open for fishing), pine ropes with bulbs over the south hedge and the gate, a dressed pine
// behind the pond with a golden fish on top, a snowman by the hedge, falling snow. COST: +6 draw calls, about 6k triangles (parkWinter.test.ts).
import * as THREE from 'three';
import { SQUARE_FESTIVALS, type PaletteName } from '@pixel-hotel/shared';
import { ball, box, cyl, hex } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { snowmanGeometry } from '../square/snow3d.ts';
import { SNOW_CAP_GLSL, woodsDress } from '../woods/woodsSeason.ts';
import { hash2, instanced, placeAt } from './outdoorKit.ts';
import type { ParkPlan } from './parkPlan.ts';

/** The park's snow: white leaning to the sky's blue, because the town's sun is warm and turned plain white into sand. */
const SNOW = new THREE.Color(hex('white')).lerp(new THREE.Color('#9cc4ff'), 0.42);
const HOLLOW = new THREE.Color('#9db8e6');
const SNOW_RGB = `vec3(${SNOW.r.toFixed(4)}, ${SNOW.g.toFixed(4)}, ${SNOW.b.toFixed(4)})`;

/** True while the park wears its winter look. */
export const parkWinter = (nowMs = Date.now()): boolean => woodsDress(nowMs).snow;

/** How far a face must look up before snow lies on it (1 = flat). Above 1 = only thin patches (a trodden deck). */
export const SNOW_ON_TOPS = 0.52;
export const SNOW_TRODDEN = 1.03;

/**
 * Snow on the top faces of everything under `root` (also instanced pieces; the woodland's snowOn does plain meshes only). Materials are
 * copied, so another place never gets the shader. Glowing and see-through materials and the objects in `skip` stay as they are.
 */
export function snowCover(root: THREE.Object3D, from = SNOW_ON_TOPS, skip: ReadonlySet<THREE.Object3D> = new Set()): void {
  const made = new Map<THREE.Material, THREE.Material>();
  const walk = (o: THREE.Object3D): void => {
    if (skip.has(o)) return;
    if (o instanceof THREE.Mesh && !Array.isArray(o.material) && !o.userData.shadowProxy) {
      const was = o.material as THREE.Material;
      if (was instanceof THREE.MeshStandardMaterial && !was.transparent && was.emissive.getHex() === 0) {
        let m = made.get(was);
        if (!m) made.set(was, (m = snowy(was, from)));
        o.material = m;
      }
    }
    o.children.forEach(walk);
  };
  walk(root);
}

function snowy(was: THREE.MeshStandardMaterial, from: number): THREE.Material {
  const m = was.clone();
  m.customProgramCacheKey = () => `park-snow:${from}`;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowAt;\nvarying float vSnowUp;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
mat4 snowM = modelMatrix;
#ifdef USE_INSTANCING
  snowM = modelMatrix * instanceMatrix;
#endif
vSnowAt = (snowM * vec4(transformed, 1.0)).xyz;
vSnowUp = normalize(mat3(snowM) * normal).y;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSnowAt;\nvarying float vSnowUp;\n${SNOW_CAP_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_RGB}, snowCap(vSnowUp, vSnowAt, ${from.toFixed(2)}));`);
  };
  return m;
}

/** A material copy that keeps the snow (three's clone() drops the shader lines): the trees that fade in front of a catch. */
export function cloneWithSnow(m: THREE.Material): THREE.Material {
  const c = m.clone();
  c.onBeforeCompile = m.onBeforeCompile;
  c.customProgramCacheKey = m.customProgramCacheKey;
  return c;
}

/** The snow on the ground at (x, z) of a w x h room: broad soft drifts, bluish in the hollows, one even tone at the rim (the ring's snow). */
export function snowGround(x: number, z: number, w: number, h: number, out: THREE.Color): THREE.Color {
  const drift = 0.5 + 0.25 * Math.sin(x * 0.9 + Math.sin(z * 0.7) * 1.4) + 0.25 * Math.sin(z * 1.1 - x * 0.35);
  const rim = Math.max(0, Math.min(1, Math.min(x, z, w - x, h - z) / 2.5));
  return out.copy(SNOW).lerp(HOLLOW, drift * drift * 0.6 * rim);
}

/** Water shallower than this is frozen (the shelf hugs the bank: ducks, casts and bobbers are farther out). */
export const ICE_DEPTH = 0.15;
const ICE_LIFT = 0.012;
/** The ice shelf on the pond's own water grid (lakeScene.ts lakeWaterGeometry: aDepth per corner). One draw call. */
export function iceShelf(water: THREE.BufferGeometry): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex('white')).lerp(new THREE.Color(hex('sky')), 0.3), roughness: 0.35 });
  m.customProgramCacheKey = () => 'park-ice';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDepth;\nvarying float vIce;\nvarying vec2 vIceAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIce = aDepth;\nvIceAt = position.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vIce;\nvarying vec2 vIceAt;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float iceN = sin(vIceAt.x * 4.3 + sin(vIceAt.y * 2.9) * 1.7) * sin(vIceAt.y * 5.1 - vIceAt.x * 1.9);
float iceEdge = ${ICE_DEPTH.toFixed(3)} + iceN * 0.05;
if (vIce > iceEdge) discard;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.045, 0.02, iceEdge - vIce) * 0.75);`,
      );
  };
  const mesh = new THREE.Mesh(water, m);
  mesh.name = 'park-ice';
  mesh.position.y = ICE_LIFT;
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return mesh;
}

/** Where the winter pieces stand (cells). The pine stands behind the pond, clear of the ring's trees; the snowman south of the hedge. */
export const PARK_PINE = { x: 8.45, z: -2.3, s: 1.5 } as const;
export const PARK_SNOWMAN = { x: 12.1, z: 13.35 } as const;

const FEST = SQUARE_FESTIVALS.find((f) => f.season === 'midwinter');
const ROPE = (FEST?.garland ?? ['forest', 'green']) as readonly PaletteName[];
const BULBS = (FEST?.bulbs ?? ['gold', 'crimson', 'butter', 'sky']) as readonly PaletteName[];

type V3 = readonly [number, number, number];
interface Lights {
  at: THREE.Matrix4[];
  tone: string[];
}
const bulb = (l: Lights, x: number, y: number, z: number, size = 0.055): void => {
  l.at.push(placeAt(x, y, z, size, size * 1.25, size));
  l.tone.push(hex(BULBS[l.at.length % BULBS.length]!));
};

/** A pine rope from a to b that hangs through by `sag`, a bulb under every second piece. */
function rope(p: THREE.Object3D, l: Lights, a: V3, b: V3, sag: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(3, Math.ceil(len / 0.24));
  const at = (u: number): THREE.Vector3 => new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u);
  for (let i = 0; i < n; i++) {
    const p0 = at(i / n);
    const p1 = at((i + 1) / n);
    const d = p1.clone().sub(p0);
    const m = cyl(p, 0.045, 0.07, d.length() + 0.05, ROPE[i % ROPE.length]!, 0, 0, 0, 5);
    m.position.copy(p0).add(p1).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    if (i % 2 === 1) bulb(l, p0.x, p0.y - 0.11, p0.z);
  }
}

/** The dressed pine: five full skirts in a tub of stones, a spiral of bulbs, and the park's own topper: a golden fish. */
function pine(p: THREE.Object3D, l: Lights, gold: THREE.Group): void {
  const { x, z, s } = PARK_PINE;
  cyl(p, 0.13 * s, 0.17 * s, 0.5 * s, 'walnut', x, 0, z, 7);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ball(p, (0.13 + hash2(i, 1, 5) * 0.05) * s, i % 2 ? 'steel' : 'slate', x + Math.cos(a) * 0.32 * s, 0.05 * s, z + Math.sin(a) * 0.32 * s, 0);
  }
  const skirts: readonly V3[] = [[0.92, 0.75, 0.32], [0.78, 0.7, 0.72], [0.62, 0.65, 1.1], [0.46, 0.6, 1.46], [0.29, 0.55, 1.8]];
  skirts.forEach(([r, h, y], k) => (cyl(p, 0.03 * s, r * s, h * s, k % 2 ? 'forest' : 'pine', x, y * s, z, 10).rotation.y = k * 0.6));
  // Snow in fat pillows on every skirt's shoulder (the green shows between them), and a white cap under the fish.
  skirts.forEach(([r, h, y], k) => {
    const n = 7 - k;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2 + k * 0.45;
      const out = r * (0.66 + hash2(i, k, 23) * 0.1);
      const pad = ball(p, r * (0.27 + hash2(i, k, 29) * 0.07) * s, 'white', x + Math.cos(a) * out * s, (y + h * (1 - out / r) + 0.015) * s, z + Math.sin(a) * out * s, 1);
      pad.scale.set(0.95, 0.42, 1.15);
      pad.rotation.set(0, -a, -0.62);
    }
  });
  cyl(p, 0.02 * s, 0.13 * s, 0.24 * s, 'white', x, 2.14 * s, z, 8);
  // The bulbs sit on the skirts' rims, winding up.
  skirts.forEach(([r, , y], k) => {
    const n = 8 - k;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.45;
      bulb(l, x + Math.cos(a) * r * 0.97 * s, (y + 0.03) * s, z + Math.sin(a) * r * 0.97 * s, 0.075);
    }
  });
  // The fish: a fat body, a tail and a fin, standing on its tail's side so it reads from every side as it turns.
  const body = ball(gold, 0.2, 'gold', 0, 0, 0, 2);
  body.scale.set(1.35, 0.95, 0.62);
  const tail = cyl(gold, 0.02, 0.17, 0.24, 'gold', 0, 0, 0, 4);
  tail.position.set(-0.36, 0, 0);
  tail.rotation.z = -Math.PI / 2;
  tail.scale.z = 0.45;
  const fin = cyl(gold, 0.01, 0.1, 0.14, 'butter', 0, 0, 0, 4);
  fin.position.set(-0.02, 0.21, 0);
  fin.scale.z = 0.4;
  for (const sz of [-1, 1]) ball(gold, 0.03, 'ink', 0.17, 0.04, sz * 0.1, 0);
  gold.position.set(x, 2.42 * s + 0.16, z);
}

export interface ParkWinter {
  group: THREE.Group;
  /** Every frame: the fish on the pine turns slowly, the bulbs breathe. */
  update(t: number, calm: boolean): void;
}

/** The winter pieces of the park (`plan` = where the gate, hedges and lamps stand). Call before cutForCatch: ropes open for a catch too. */
export function buildParkWinter(parent: THREE.Object3D, plan: ParkPlan): ParkWinter {
  const group = new THREE.Group();
  group.name = 'park-winter';
  const solid = new THREE.Group();
  const tree = new THREE.Group();
  const fish = new THREE.Group();
  const l: Lights = { at: [], tone: [] };
  const g = plan.gate;
  const half = g.gap / 2 + 0.3;
  // South: gate to lamp on both sides, over the hedge and the bench, each in two loops held by a slim post.
  for (const lamp of plan.lamps.slice(0, 2)) {
    const side = lamp.x < g.x ? -1 : 1;
    const from: V3 = [g.x + side * (half + 0.42), 1.95, g.z + 0.1];
    const mid: V3 = [(from[0] + lamp.x) / 2, 1.8, lamp.z + 0.12];
    cyl(solid, 0.04, 0.05, 1.86, 'walnut', mid[0], 0, mid[2], 6);
    ball(solid, 0.08, 'crimson', mid[0], 1.9, mid[2], 1);
    rope(solid, l, from, mid, 0.34);
    rope(solid, l, mid, [lamp.x, 1.84, lamp.z], 0.34);
  }
  // The gate: a rope wound along the bent trunks, inside the arch, and a crimson bow under its lantern chain.
  const arch: readonly (readonly [number, number])[] = [[half - 0.2, 0.75], [half - 0.42, 1.55], [0.6, 2.05], [0.14, 2.24]];
  for (const s of [-1, 1])
    for (let i = 0; i < arch.length - 1; i++) rope(solid, l, [g.x + s * arch[i]![0], arch[i]![1], g.z + 0.2], [g.x + s * arch[i + 1]![0], arch[i + 1]![1], g.z + 0.2], 0.02);
  for (const s of [-1, 1]) {
    box(solid, 0.22, 0.15, 0.07, 'crimson', g.x + s * 0.13, 2.24, g.z + 0.3, 0.02).rotation.z = s * 0.35;
    box(solid, 0.07, 0.26, 0.05, 'crimson', g.x + s * 0.06, 2.0, g.z + 0.3, 0).rotation.z = s * 0.25;
  }
  // Holly berries along the south hedges, where the summer flowers stood.
  const berries: THREE.Matrix4[] = [];
  plan.flowers.forEach((f, i) => {
    if (hash2(i, 5, 71) < 0.45) return;
    const z = plan.hedges[0]!.z0 - 0.2 + hash2(i, 6, 71) * 0.4;
    for (const [dx, dy] of [[0, 0], [0.07, 0.02], [0.03, 0.07]] as const) berries.push(placeAt(f.x + dx, 0.4 + dy, z > plan.hedges[0]!.z0 ? plan.hedges[0]!.z0 + 0.26 : plan.hedges[0]!.z0 - 0.26, 0.045));
  });
  pine(tree, l, fish);
  group.add(solid, tree, fish);
  mergeStatic(solid, { lite: true });
  mergeStatic(tree, { lite: true }); // its own batch: it brings its own snow
  mergeStatic(fish, { palette: true });
  snowCover(solid, 0.4);
  const berryMesh = instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: hex('crimson'), roughness: 0.5 }), berries, undefined, false);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = instanced(new THREE.OctahedronGeometry(1, 1), glow, l.at, l.tone, false);
  bulbs.name = 'park-bulbs';
  const man = new THREE.Mesh(snowmanGeometry(3, hex('crimson'), 0.55), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  man.name = 'park-snowman';
  man.position.set(PARK_SNOWMAN.x, 0, PARK_SNOWMAN.z);
  man.rotation.y = Math.PI * 0.85; // looks over the hedge into the park
  man.castShadow = true;
  man.receiveShadow = true;
  group.add(berryMesh, bulbs, man);
  group.traverse((o) => (o.raycast = () => {}));
  parent.add(group);
  return {
    group,
    update(t, calm) {
      fish.rotation.y = calm ? 0.6 : t * 0.5;
      glow.color.setScalar(calm ? 1 : 0.92 + Math.sin(t * 1.6) * 0.08);
    },
  };
}
