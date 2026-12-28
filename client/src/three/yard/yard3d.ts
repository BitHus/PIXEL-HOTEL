// OUTSIDE (24 Dec): draws the plan of yardPlan.ts: the ground, lanes, houses, trees and yard things round the tavern, the hotel garden round your own
// room. Everything is built from the town's own kit (houses, props, trees, lanterns) and BAKED: ONE draw for all of it (in tiles, so what
// the camera does not see costs nothing), one additive mesh for the lit
// windows, lanterns and their light on the ground. No shadow pass (the ground carries a painted foot under every piece), nothing to tap.
// The far edge melts into the sky colour of the stage, so there is no rim. The room's own light is untouched: these are only more things under it.
import * as THREE from 'three';
import { facadeLook, type FacadeLook, TOWN_SEASON_TINTS, townLeaf, type PaletteName, type TownGrade, type TownRgb } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { windingLine } from '../nature/groundPaint.ts';
import { GRASS_LOOK, GROUND_NOISE } from '../nature/groundLook.ts';
import { natureMaterial, painted } from '../nature/paint3d.ts';
import { crown, leafDome, leafTone, type Soup } from '../nature/foliage.ts';
import { addSoup, bush, fence, flowers, grass, type NatureLook, rock, shade, tree } from '../nature/plants3d.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { windmillSails, SAILS } from '../square/townShapes3d.ts';
import { chimneyTop, houseFacade } from '../square/townHouses3d.ts';
import { gableSnow, pillow, ringSnow, spire } from '../square/snowCap3d.ts';
import { cone, disc, plate, shell, tint, type Tone, tube } from '../square/townPieces3d.ts';
import { townProp } from '../square/townProps3d.ts';
import { setTownSeason } from '../square/townSeason3d.ts';
import { LANTERN_Y, lanternPost, STONE, STONE_LIGHT, WOOD_DARK } from '../square/streetPieces3d.ts';
import { townHour, townTarget } from '../square/hourGrade.ts';
import { bake, bakeHide, freeTemplate } from '../square/squareBake.ts';
import { woodsDress, type WoodsDress } from '../woods/woodsSeason.ts';
import { outOf, planYard, roadGap, YARD_Y, type YardPlan, type YardRoom } from './yardPlan.ts';

/** Where the land begins to melt into the sky, and where it is gone (units from the room's middle). */
export const FADE = [27, 41] as const;
/** Half the diagonal of the smallest tavern (18 x 16), the room FADE was made for. */
const FADE_ROOM = Math.hypot(18, 16) / 2;
/** Where the land round a room of w x h melts: a bigger room pushes it out, so the houses at its walls stay as clear as round the first tavern. */
export function fadeOf(w: number, h: number): [number, number] {
  const more = Math.max(0, Math.hypot(w, h) / 2 - FADE_ROOM);
  return [FADE[0] + more, FADE[1] + more];
}

type P = THREE.Object3D;

export interface Yard {
  group: THREE.Group;
  /** Chimney tops of the nearest houses (world units), for the room's own smoke mesh. */
  chimneys: { x: number; y: number; z: number }[];
  snow: boolean;
  plan: YardPlan;
  night(on: boolean): void;
}

export const meltUniforms = { uSky: { value: new THREE.Color() }, uMid: { value: new THREE.Vector2() }, uFade: { value: new THREE.Vector2(...FADE) }, uGain: { value: new THREE.Color(1, 1, 1) } };
/** Mixes the finished pixel into the sky colour far out (after tone mapping: the sky itself is not tone mapped). */
export function meltAway<M extends THREE.Material>(m: M, key: string, line: string): M {
  const was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    Object.assign(s.uniforms, meltUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vYard;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvYard = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSky;\nuniform vec2 uMid;\nuniform vec2 uFade;\nuniform vec3 uGain;\nvarying vec2 vYard;' + (key === 'yard-solid' ? SNOW_GLSL : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>${key === 'yard-solid' ? GRASS_LOOK : ''}`)
      // The lamps and the kitchen fire inside do not colour the land outside (owner 24 Dec: no orange wash); it is lighter work for a phone too.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_POINT_LIGHTS > 0 )', '( 0 > 1 )'))
      .replace('#include <tonemapping_fragment>', `${key === 'yard-solid' ? `gl_FragColor.rgb *= uGain;\n${SNOW_LOOK}` : ''}#include <tonemapping_fragment>\nfloat yardFar = smoothstep(uFade.x, uFade.y, distance(vYard, uMid));\n${line}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
/**
 * WINTER GARDEN (27 Dec, owner: "a plain grey floor"): the snow outside a room. Everything painted 'snow' keeps a cool white (the evening lamps turned
 * it beige), and the ground carries wind-blown drifts: a lit crest and a blue hollow, laid in world size, so no tile repeats and no triangle is added.
 */
const SNOW_GLSL = `${GROUND_NOISE}
float yDrift(vec2 p) { return ySn(p * vec2(0.34, 0.5) + ySn(p * 0.21) * 1.6) * 0.72 + ySn(p * 1.1 + 9.0) * 0.28; }`;
const SNOW_LOOK = `vec3 yc = diffuseColor.rgb / max(diffuse, vec3(0.01));
bool ySnow = vPat > 7.5 && vPat < 8.5;
if (ySnow || min(yc.r, min(yc.g, yc.b)) > 0.62) {
  float yl = dot(gl_FragColor.rgb, vec3(0.3, 0.55, 0.15));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, yl * vec3(0.93, 1.0, 1.14), clamp((gl_FragColor.r * 1.2 / max(gl_FragColor.b, 0.001) - 1.0) * 6.0, 0.0, 1.0));
  if (ySnow && vNatP.y < ${(YARD_Y + 0.02).toFixed(2)}) {
    float d = yDrift(vNatP.xz) - yDrift(vNatP.xz + vec2(0.42, -0.3));
    gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.87, 0.97), smoothstep(0.03, 0.12, -d)) * (1.0 + 0.1 * smoothstep(0.03, 0.1, d));
  }
}
`;
const solidMat = meltAway(natureMaterial({ ground: YARD_Y }), 'yard-solid', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, yardFar);');
const glowMat = meltAway(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 'yard-glow', 'gl_FragColor.rgb *= 1.0 - yardFar;');
const VILLAGE_TONE = new THREE.Color(1.15, 1.13, 1.04);
/** 25 DEC: the great hall lights itself evenly (core/stage.ts HALL); at night the court outside takes that light back to a blue evening. */
const COURT_NIGHT = new THREE.Color(0.37, 0.45, 0.8);
const GARDEN_TONE = new THREE.Color(1.02, 0.94, 0.76);
/** 25 DEC: your own room has a neutral light now (core/stage.ts ROOM); the garden outside keeps its blue evening. */
const GARDEN_NIGHT = new THREE.Color(0.62, 0.68, 0.98);
/** The windows and lanterns by night and by day. Owner 24 Dec: no yellow glow over everything; the outside stays calm and cool, the lamps small. */
const NIGHT_GLOW = 0.62;
const DAY_GLOW = 0.2;
/** LANTERNS 24 DEC: at night the village's lantern pools (only those, not the windows) burn this much stronger; by day they are as they were. */
const NIGHT_POOL = 3.2;

/**
 * DAY OUTSIDE (25 Dec, play test: noon on the square, night round the tavern one door further). The room keeps its candlelight at every hour;
 * only the land outside and the sky follow the square's clock. At night the gain is 1: the approved evening look does not change.
 * DAY_SHARE: the land stays under the square's full noon, so the room in the middle still reads as the lit, warm place.
 */
const DAY_SHARE = 0.62;
const WHITE = new THREE.Color(1, 1, 1);
const lum = (sky: THREE.Color, skyI: number, sun: THREE.Color, sunI: number): THREE.Color => sky.clone().multiplyScalar(skyI).add(sun.clone().multiplyScalar(sunI * 0.7));
const srgb = (c: TownRgb): THREE.Color => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
/** What the land outside must be multiplied by, given the light the room has now (linear, per channel). */
export function yardGain(g: Pick<TownGrade, 'hemi' | 'hemiI' | 'sun' | 'sunI' | 'pools'>, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight): THREE.Color {
  const want = lum(srgb(g.hemi), g.hemiI, srgb(g.sun), g.sunI);
  const have = lum(hemi.color, hemi.intensity, sun.color, sun.intensity);
  const day = 1 - Math.max(0, Math.min(1, g.pools));
  const k = (w: number, h: number): number => 1 + (Math.max(1, (w / Math.max(0.05, h)) * DAY_SHARE) - 1) * day;
  return new THREE.Color(k(want.r, have.r), k(want.g, have.g), k(want.b, have.b));
}
const gradeNow = (snow: boolean): TownGrade => townTarget(true, townHour(), snow);
/** The sky over a room with land round it at this hour; null = the stage's own (night, or the stage's day toggle). */
export function yardSky(world: { group: THREE.Object3D }, stageNight: boolean): string | null {
  const yard = stageNight ? world.group.getObjectByName('yard') : undefined;
  if (!yard) return null;
  const g = gradeNow(yard.userData.snow === true);
  if (g.pools >= 1) return null;
  const night = new THREE.Color('#141a33');
  return `#${srgb(g.sky).lerp(night, Math.max(0, Math.min(1, g.pools))).getHexString()}`;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Any colour as a material for the bake (it only reads the colour). */
function paint(c: THREE.Color): THREE.MeshStandardMaterial {
  const k = c.getHexString();
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: c })));
  return m;
}
const own = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true });
const lantern = (): THREE.Material => mat('gold', 1.6);

/** The ground's own colour at a spot: the land and the rim of every painted shade ask it, so a shade melts into the grass. */
type GroundTone = (x: number, z: number) => THREE.Color;
function groundTone(snow: boolean, leaf: (n: PaletteName) => PaletteName): GroundTone {
  const [a, b, c] = snow ? [new THREE.Color('#cbd3e0'), new THREE.Color('#bcc7d9'), new THREE.Color('#d8dee8')] : [new THREE.Color('#56965a'), shade(leaf('forest'), 'pine', 0.3), shade(leaf('green'), leaf('lime'), 0.25)];
  return (x, z) => {
    const n = Math.sin(x * 0.42 + 1.7 * Math.sin(z * 0.21)) * Math.sin(z * 0.37 - x * 0.13);
    return a.clone().lerp(n < 0 ? b : c, Math.abs(n) * (snow ? 0.25 : 0.12));
  };
}

/** The plain ground: soft patches, a little darker by the woods; the grass itself is the shader's (GRASS_LOOK). */
function ground(p: P, cx: number, cz: number, rim: number, snow: boolean, tone: GroundTone): void {
  // Under snow the drifts are drawn by the shader (SNOW_LOOK): a coarse disc will do.
  const rings = snow ? [0, 16, 27, rim] : [0, 10, 13, 16, 19, 22, 26, 31, rim];
  const N = snow ? 16 : 32;
  const pos: number[] = [];
  const col: number[] = [];
  const at = (r: number, k: number): void => {
    const t = (k / N) * Math.PI * 2;
    const [x, z] = [cx + Math.cos(t) * rings[r]!, cz + Math.sin(t) * rings[r]!];
    pos.push(x, 0, z);
    const m = tone(x, z);
    col.push(m.r, m.g, m.b);
  };
  for (let r = 0; r + 1 < rings.length; r++)
    for (let k = 0; k < N; k++) {
      at(r, k); at(r + 1, k + 1); at(r + 1, k);
      if (r > 0) { at(r, k); at(r, k + 1); at(r + 1, k + 1); }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  p.add(painted(new THREE.Mesh(g, own), snow ? 'snow' : 'grass'));
}

/** A lane: an uneven strip along a winding line. */
function strip(p: P, pts: readonly (readonly [number, number])[], w: number, y: number, tone: THREE.Color, pat: 'stone' | 'none', per: number, rough: number): void {
  const line = windingLine(pts, per);
  const pos: number[] = [];
  const edge = (i: number, s: 1 | -1): [number, number, number] => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (w / 2) * (1 + (hash2(i, s + 3, 11) - 0.5) * rough);
    return [line[i]![0] - ((b[1] - a[1]) / len) * half * s, 0, line[i]![1] + ((b[0] - a[0]) / len) * half * s];
  };
  for (let i = 0; i + 1 < line.length; i++) {
    const [l0, r0, l1, r1] = [edge(i, 1), edge(i, -1), edge(i + 1, 1), edge(i + 1, -1)];
    pos.push(...l0, ...l1, ...r0, ...r0, ...l1, ...r1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = painted(new THREE.Mesh(g, paint(tone)), pat);
  m.position.y = y;
  p.add(m);
}

/** A ground colour in the shade: `k` of its light is left, and a little of it turns cool. */
const shaded = (c: THREE.Color, k: number): THREE.Color => c.setRGB(c.r * k * 0.95, c.g * k, c.b * Math.min(1, k * 1.08));

/** The soft shade under a tree: dark at the trunk, the ground's own tone at the rim. */
function treeFoot(p: P, x: number, z: number, r: number, snow: boolean, tone: GroundTone, n: number): void {
  const [pos, col]: [number[], number[]] = [[], []];
  const v = (vx: number, vz: number, c: THREE.Color): void => { pos.push(vx, 0, vz); col.push(c.r, c.g, c.b); };
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2];
    const at = (t: number, k: number, s: number): void => v(Math.sin(t) * r * k, Math.cos(t) * r * k, s < 1 ? shaded(tone(x, z), s) : tone(x + Math.sin(t) * r, z + Math.cos(t) * r));
    at(0, 0, 0.45); at(a, 1, 1); at(b, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = painted(new THREE.Mesh(g, own), snow ? 'none' : 'grass');
  m.position.set(x, 0.03, z);
  p.add(m);
}

/** The shade a house throws on the ground: dark along its walls, melting into the grass, longer to the side away from the light. */
function houseFoot(p: P, x0: number, z0: number, x1: number, z1: number, snow: boolean, tone: GroundTone): void {
  const near: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const [e, l] = [0.6, 1.5];
  const far: [number, number][] = [[x0 - e, z0 - e], [x1 + l * 0.8, z0 - l], [x1 + l * 0.8, z1 + 0.1], [x0 - e * 0.5, z1 + e]];
  const [pos, col]: [number[], number[]] = [[], []];
  const v = ([x, z]: [number, number], k: number): void => { const c = k < 1 ? shaded(tone(x, z), k) : tone(x, z); pos.push(x, 0, z); col.push(c.r, c.g, c.b); };
  const K = snow ? 0.66 : 0.5;
  near.forEach((a, i) => {
    const [b, f0, f1] = [near[(i + 1) % 4]!, far[i]!, far[(i + 1) % 4]!];
    v(a, K); v(f1, 1); v(f0, 1);
    v(a, K); v(b, K); v(f1, 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = painted(new THREE.Mesh(g, own), snow ? 'none' : 'grass');
  m.position.y = 0.03;
  p.add(m);
}

/** One run of the castle's curtain wall: coursed stone, a lighter coping, merlons, snow along the top in winter. */
export function rampart(p: P, x0: number, z0: number, x1: number, z1: number, snow: boolean): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const lid = snow ? paint(shade('white', 'sky', 0.12)) : STONE_LIGHT;
  painted(shell(p, ax ? len : 0.8, 1.35, ax ? 0.8 : len, STONE, x, 0, z), 'stone');
  painted(shell(p, ax ? len : 1, 0.16, ax ? 1 : len, STONE_LIGHT, x, 1.35, z), 'none');
  plate(p, ax ? len : 1, ax ? 1 : len, STONE_LIGHT, x, 1.51, z, 'y');
  const n = Math.max(1, Math.round(len / 1.3));
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    const [mx, mz] = [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k];
    painted(shell(p, ax ? 0.66 : 0.9, 0.42, ax ? 0.9 : 0.66, STONE, mx, 1.51, mz), 'stone');
    painted(shell(p, ax ? 0.74 : 0.98, 0.12, ax ? 0.98 : 0.74, lid, mx, 1.93, mz), 'none');
    plate(p, ax ? 0.74 : 0.98, ax ? 0.98 : 0.74, lid, mx, 2.05, mz, 'y');
  }
}

/** A round wall tower with a pointed roof (white under snow). */
export function tower(p: P, x: number, z: number, h: number, snow: boolean): void {
  painted(tube(p, 1.05, 1.15, h, STONE, x, 0, z, 10), 'stone');
  painted(tube(p, 1.25, 1.25, 0.18, STONE_LIGHT, x, h, z, 10), 'none');
  painted(cone(p, 1.35, 1.7, tint('slate', 'navy', 0.3), x, h + 0.18, z, 10), snow ? 'tiles' : 'none');
  if (snow) ringSnow(p, { sides: 8, seed: Math.round(x + z * 3), thick: 0.16, tip: 0.88, notch: 0.66, at: spire(x, z, 1.35, h + 0.18, h + 1.88, 8, 0.4) });
}

/** A hedge of round leafy bunches that grow into each other, light and mid green by turns; in winter the snow lies in soft pillows on their
 * tops (27 Dec: the painted clumps of the town's bushes; the six-sided domes under one long roll read as dark cut stones). */
function hedge(p: P, x0: number, z0: number, x1: number, z1: number, snow: boolean, leaf: (n: PaletteName) => PaletteName): void {
  const len = Math.hypot(x1 - x0, z1 - z0) + 0.7;
  const g = new THREE.Group();
  g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  g.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  p.add(g);
  const n = Math.max(1, Math.round(len / 1.3));
  const tones = [leafTone(leaf('forest'), leaf('green'), leaf('green')), leafTone(leaf('forest'), leaf('green'), leaf('lime'))];
  const s: Soup = { pos: [], nrm: [], col: [], uv: [] };
  crown(s, Array.from({ length: n }, (_v, i) => {
    const k = hash2(i + 1, n, Math.round(x0 * 7 + z0));
    return { x: ((i + 0.5) / n - 0.5) * (len - 0.5), y: 0.4 + k * 0.05, z: (i % 2 ? 0.05 : -0.05), r: 0.78 + k * 0.08, h: 0.52 + k * 0.06, n: 6, tone: tones[i % 2]! };
  }), tones[0]!, { snow, seed: n });
  addSoup(g, s);
}

/** A vegetable garden asleep in the snow (27 Dec sheet): dark planks, a soft heap on every row and a few winter cabbages that look out. */
function winterBeds(p: P, w: number, d: number, look: NatureLook): void {
  const [x0, x1, z0, z1] = [0.12, w - 0.12, 0.12, d - 0.12];
  for (const f of [[x0, z0, x1, z0], [x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, x1 - 0.95, z1]] as const) fence(p, ...f, look);
  const n = Math.max(1, Math.round((d - 0.5) / 1.15));
  const s: Soup = { pos: [], nrm: [], col: [] };
  const green = leafTone('forest', 'green', 'lime');
  for (let i = 0; i < n; i++) {
    const z = n === 1 ? d / 2 : 0.66 + (i * (d - 1.32)) / (n - 1);
    painted(shell(p, w - 0.6, 0.16, 0.6, WOOD_DARK, w / 2, 0, z), 'planks');
    const heap = new THREE.Group();
    heap.position.set(w / 2, 0, z);
    p.add(heap);
    gableSnow(heap, { len: w - 0.74, run: 0.3, yAt: (u) => 0.2 - 0.5 * u * u, seed: i * 5 + 2, small: true, thick: 0.12, lobe: 0.95, tip: 0.96, notch: 0.8 });
    for (let k = 0; k < 2; k++) leafDome(s, w * (0.3 + 0.42 * k + 0.08 * (i % 2)), 0.26, z, { rx: 0.24, ry: 0.24, n: 4, yaw: i + k * 2, seed: i + k, open: true, droop: 0.2 }, green);
  }
  addSoup(p, s);
}

/** The garden's basin: a round stone pool with a column and a bowl; the water stands still, frozen in winter. */
function basin(p: P, x: number, z: number, snow: boolean): void {
  const flat = (r: number, y: number, c: Tone): void => void (painted(disc(p, r, c, x, y, z, 16), 'none').rotation.x = -Math.PI / 2);
  painted(tube(p, 1.7, 1.78, 0.46, STONE, x, 0, z, 16), 'stone');
  flat(1.7, 0.46, snow ? paint(shade('white', 'sky', 0.12)) : STONE_LIGHT);
  flat(1.42, 0.475, snow ? paint(shade('sky', 'white', 0.55)) : tint('sky', 'navy', 0.4));
  painted(tube(p, 0.16, 0.26, 0.9, STONE, x, 0.47, z, 8), 'none');
  painted(tube(p, 0.72, 0.24, 0.26, STONE_LIGHT, x, 1.3, z, 12), 'none');
  flat(0.72, 1.56, snow ? paint(shade('white', 'sky', 0.12)) : tint('sky', 'navy', 0.3));
  painted(cone(p, 0.2, 0.5, STONE_LIGHT, x, 1.56, z, 8), 'none');
}

/** The village spruce, taller than the roofs' eaves; in Midwinter it wears bulbs and a star. */
function festiveTree(p: P, x: number, z: number, look: NatureLook, lit: boolean): void {
  const s = 1.9;
  tree(p, 'pine', x, z, s, 5, look);
  if (!look.snow || !lit) return;
  const tones = ['gold', 'red', 'cyan', 'orange'] as const;
  for (let i = 0; i < 18; i++) {
    const t = i / 18;
    const y = (0.62 + t * 1.75) * s;
    const r = (0.92 - t * 0.78) * s;
    const a = i * 1.13;
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mat(tones[i % tones.length]!, 1.6));
    b.position.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    p.add(b);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat('gold', 2));
  star.position.set(x, 2.62 * s, z);
  p.add(star);
}

/** A light pool's strength over its radius: it fades slowly at the rim, or it reads as a disc. */
const SOFT: readonly (readonly [number, number])[] = [[0, 0.5], [0.4, 0.2], [0.75, 0.03], [1, 0]];
/** Round pools of warm light as additive geometry (vertex colours fall to black at the rim). */
function pools(list: YardPlan['pools']): THREE.BufferGeometry {
  const warm = new THREE.Color('#ffd3a0');
  const pos: number[] = [];
  const col: number[] = [];
  const N = 9;
  const v = (x: number, z: number, k: number): void => { pos.push(x, 0.06, z); col.push(warm.r * k, warm.g * k, warm.b * k); };
  for (const q of list)
    for (let k = 0; k < N; k++) {
      const [a, b] = [(k / N) * Math.PI * 2, ((k + 1) / N) * Math.PI * 2];
      const at = (t: number, r: number, s: number): void => v(q.x + Math.cos(t) * q.r * r, q.z + Math.sin(t) * q.r * r, q.s * s);
      at(0, 0, SOFT[0]![1]); at(b, ...SOFT[1]!); at(a, ...SOFT[1]!);
      for (let i = 1; i + 1 < SOFT.length; i++) {
        const [n, f] = [SOFT[i]!, SOFT[i + 1]!];
        at(a, ...n); at(b, ...n); at(b, ...f);
        at(a, ...n); at(b, ...f); at(a, ...f);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Every solid and lit piece of the plan as meshes, y 0 = the ground outside (the test measures them one by one). */
export function yardPieces(plan: YardPlan, room: YardRoom, dress: WoodsDress): THREE.Group {
  const { snow, season } = dress;
  const leaf = (n: PaletteName): PaletteName => townLeaf(season, n);
  const look: NatureLook = { snow, leaf, blooms: season === 'summer' ? undefined : TOWN_SEASON_TINTS[season].blooms } as NatureLook;
  setTownSeason(season); // the town's props read their leaves from it
  const t = new THREE.Group();
  const under = new THREE.Group();
  under.name = 'ground';
  t.add(under);
  const { w, h } = room;
  const fade = fadeOf(w, h);
  const tone = groundTone(snow, leaf);
  ground(under, w / 2, h / 2, fade[1] + 1, snow, tone);
  const bank = snow ? new THREE.Color('#e4e9f1') : shade('forest', 'oak', 0.3);
  const cobble = snow ? new THREE.Color('#827d84') : new THREE.Color('#9b8a77');
  for (const r of plan.roads) strip(under, r.pts, r.w + 0.5, 0.012, bank, 'none', 4, 0.3);
  for (const r of plan.roads) strip(under, r.pts, r.w, 0.022, cobble, 'stone', 4, 0.14);
  for (const f of plan.fields) {
    const earth = paint(snow ? new THREE.Color('#85889a') : shade('walnut', 'forest', 0.4));
    const crop = paint(snow ? new THREE.Color('#aeb2ba') : shade(leaf('forest'), leaf('green'), 0.7));
    const n = Math.round(f.d / 0.7);
    for (let i = 0; i < n; i++) {
      const z = f.z - f.d / 2 + ((i + 0.5) * f.d) / n;
      painted(plate(under, f.w, 0.66, earth, f.x, 0.014, z, 'y'), 'none');
      painted(plate(under, f.w - 0.3, 0.3, crop, f.x, 0.05, z, 'y'), 'none');
    }
  }

  for (const f of plan.walls) rampart(t, ...f, snow);
  for (const q of plan.towers) tower(t, q.x, q.z, q.h, snow);
  plan.homes.forEach((b, i) => {
    const g = new THREE.Group();
    g.name = `home ${b.name}`;
    t.add(g);
    houseFoot(under, b.col, b.row, b.col + b.w, b.row + b.d, snow, tone);
    const base = facadeLook(b, i);
    // The hotel's wings are one house: cream walls on a stone foot, the same red roof and blue shutters.
    const wing: Partial<FacadeLook> = room.theme === 'garden' && b.roof === 'crimson' ? { plaster: 'cream', wash: null, timber: 'walnut', base: 'stone', shutters: 'navy', awning: null, shed: false } : {};
    houseFacade(g, b, { ...base, ...wing }, snow, b.name.startsWith('Yard far'), true);
    if (b.shape === 'windmill') {
      const sails = new THREE.Group();
      const yaw = -Math.PI / 2;
      sails.position.set(b.col + b.w / 2 + Math.sin(yaw) * SAILS.out, SAILS.y, b.row + b.d / 2 + Math.cos(yaw) * SAILS.out);
      sails.rotation.y = yaw;
      windmillSails(sails);
      g.add(sails);
    }
  });
  const piece = (name: string, f: (g: THREE.Group) => void): void => {
    const g = new THREE.Group();
    g.name = name;
    t.add(g);
    f(g);
  };
  // Farther out a tree has melted into the sky for more than two thirds (meltAway): not built.
  plan.trees.forEach((q, i) => Math.hypot(q.x - w / 2, q.z - h / 2) < 34.5 + (fade[0] - FADE[0]) * 0.8 && piece(`tree ${q.kind}`, (g) => {
    tree(g, q.kind, q.x, q.z, q.s, i + 3, look, q.far);
    treeFoot(under, q.x + 0.15, q.z - 0.1, 1.35 * q.s, snow, tone, q.far ? 4 : 6);
  }));
  plan.bushes.forEach((q, i) => piece('bush', (g) => bush(g, q.x, q.z, q.s, i, look, !snow && i % 2 === 0)));
  plan.props.forEach((q, i) => piece(`prop ${q.kind}`, (g) => {
    if (snow && q.kind === 'posy') return; // no blooms in the snow: white balls in a box read as tiny trees
    g.position.set(q.x, 0, q.z);
    g.rotation.y = q.yaw;
    const inner = new THREE.Group();
    inner.position.set(-q.w / 2, 0, -q.d / 2);
    g.add(inner);
    if (snow && q.kind === 'garden') return winterBeds(inner, q.w, q.d, look);
    townProp(inner, { kind: q.kind, col: 0, row: 0, w: q.w, d: q.d }, i, snow);
  }));
  for (const f of plan.fences) piece('fence', (g) => fence(g, ...f, look));
  for (const f of plan.hedges) piece('hedge', (g) => hedge(g, ...f, snow, leaf));
  for (const q of plan.lamps) piece('lamp', (g) => {
    g.position.set(q.x, 0, q.z);
    g.rotation.y = q.yaw;
    lanternPost(g, 0, 0, lantern());
    if (snow) painted(cone(g, 0.2, 0.12, 'white', 0, LANTERN_Y + 0.37, 0, 4), 'none');
  });
  if (plan.basin) piece('basin', (g) => basin(g, plan.basin!.x, plan.basin!.z, snow));
  piece('tree festive', (g) => festiveTree(g, plan.festive.x, plan.festive.z, look, dress.festive === true));
  if (snow) {
    piece('snowman', (g) => {
      const { x, z } = plan.snowman;
      const white = paint(new THREE.Color('#d9dde4'));
      for (const [y, q] of [[0.3, 0.36], [0.78, 0.26], [1.14, 0.18]] as const) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(q, 7, 5), white);
        m.position.set(x, y, z);
        g.add(painted(m, 'none'));
      }
      painted(tube(g, 0.13, 0.15, 0.2, 'night', x, 1.27, z, 7), 'none');
      painted(tube(g, 0.24, 0.24, 0.03, 'night', x, 1.26, z, 7), 'none');
      painted(tube(g, 0.2, 0.22, 0.09, 'crimson', x, 0.95, z, 7), 'none');
      const nose = painted(cone(g, 0.04, 0.2, 'orange', 0, 0, 0, 4), 'none');
      nose.rotation.x = Math.PI / 2;
      nose.position.set(x, 1.14, z + 0.24);
      for (const s of [-1, 1]) plate(g, 0.045, 0.05, 'outline', x + s * 0.07, 1.18, z + 0.176);
    });
  }
  // Grass, flowers and a few stones on the open ground near the room (none in the paved court).
  for (let i = 0; i < (room.theme === 'court' ? 0 : 70); i++) {
    const [x, z] = [-9 + hash2(i, 1, 21) * (w + 18), -9 + hash2(i, 2, 22) * (h + 18)];
    const out = outOf(x, z, w, h);
    if (out < 0.5 || roadGap(plan.roads, x, z) < 0.3 || (Math.abs(x - room.doorX) < 1.6 && z > h)) continue;
    if (plan.homes.some((b) => x > b.col - 0.3 && x < b.col + b.w + 0.3 && z > b.row - 0.3 && z < b.row + b.d + 0.3)) continue;
    if (i % 9 === 0) piece('rock', (g) => rock(g, x, z, 0.55, i, look));
    else if (i % 3 === 0 && !snow) flowers(under, x, z, 0.4, i, look, 4);
    else if (!snow) grass(under, x, z, 1, i, look, 5);
  }
  return t;
}

/** The side (units) of one tile of the land. Measured (tavern/tavernBudget.test.ts, worst phone window, 13.2k triangles in all): 6 = 5.3k, 8 = 6.4k, 12 = 9.5k. */
const TILE = 6;
/**
 * The baked land cut into square tiles in ONE batched draw: a phone sees a small part of the village, the rest is not drawn. Same triangles, same
 * picture, still one draw call (every triangle belongs to the tile its middle lies in).
 */
export function tiled(src: THREE.BufferGeometry, material: THREE.Material, size = TILE): THREE.BatchedMesh {
  const pos = src.getAttribute('position');
  const byTile = new Map<string, number[]>();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const mid = (a: (n: number) => number): number => Math.floor((a(i) + a(i + 1) + a(i + 2)) / 3 / size);
    const k = `${mid((n) => pos.getX(n))},${mid((n) => pos.getZ(n))}`;
    const list = byTile.get(k);
    if (list) list.push(i);
    else byTile.set(k, [i]);
  }
  const b = new THREE.BatchedMesh(byTile.size, pos.count, 0, material);
  b.name = 'yardLand';
  b.sortObjects = false;
  for (const list of byTile.values()) {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(src.attributes)) {
      const arr = new Float32Array(list.length * 3 * a.itemSize);
      list.forEach((v, i) => arr.set((a.array as Float32Array).subarray(v * a.itemSize, (v + 3) * a.itemSize), i * 3 * a.itemSize));
      g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    b.setMatrixAt(b.addInstance(b.addGeometry(g)), new THREE.Matrix4());
    g.dispose();
  }
  return b;
}

const baked = new Map<string, { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry; plan: YardPlan; pool: Float32Array }>();
/** The outside of a room. The baked geometry is kept: a wall item that moves the kitchen hearth rebuilds the room, not the village. */
export function buildYard(room: YardRoom, nowMs = Date.now()): Yard {
  const dress = woodsDress(nowMs);
  let cells = '';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) cells += room.inside(c, r) ? 1 : 0;
  const key = [room.theme, room.w, room.h, room.doorX, dress.snow, dress.season, dress.festive, cells].join();
  let b = baked.get(key);
  if (!b) {
    const plan = planYard(room);
    const t = bakeHide(yardPieces(plan, room, dress), 'down');
    const made = bake(t);
    freeTemplate(t);
    const light = pools(plan.pools);
    const glow = made.glow!;
    for (const name of Object.keys(glow.attributes)) if (!light.getAttribute(name)) glow.deleteAttribute(name);
    const pool = (light.getAttribute('color').array as Float32Array).slice(); // the pools are the tail of the joined colours
    b = { solid: made.solid!, glow: joinTwo(glow, light), plan, pool };
    baked.clear();
    baked.set(key, b);
  }
  // Your room has the plain blue moon, the tavern a softer dusk: this keeps the snow and the walls a calm grey in both.
  solidMat.color.copy(room.theme === 'garden' ? GARDEN_TONE : VILLAGE_TONE);
  const group = new THREE.Group();
  group.name = 'yard';
  group.position.y = YARD_Y;
  const solid = tiled(b.solid, solidMat);
  const lit = new THREE.Mesh(b.glow, glowMat);
  lit.renderOrder = 2;
  solid.receiveShadow = true;
  group.userData.snow = dress.snow;
  let hemi: THREE.HemisphereLight | undefined;
  let sun: THREE.DirectionalLight | undefined;
  let isNight = true;
  let shownPools = -1;
  let nextAt = 0;
  solid.onBeforeRender = function (this: THREE.BatchedMesh, r, scene, ...rest) {
    THREE.BatchedMesh.prototype.onBeforeRender.call(this, r, scene, ...rest); // leaves out the tiles the camera does not see
    if (scene.background instanceof THREE.Color) meltUniforms.uSky.value.copy(scene.background);
    meltUniforms.uMid.value.set(room.w / 2, room.h / 2);
    meltUniforms.uFade.value.set(...fadeOf(room.w, room.h));
    if (performance.now() < nextAt) return;
    nextAt = performance.now() + 500;
    hemi ??= scene.children.find((o): o is THREE.HemisphereLight => (o as THREE.HemisphereLight).isHemisphereLight === true);
    sun ??= scene.children.find((o): o is THREE.DirectionalLight => (o as THREE.DirectionalLight).isDirectionalLight === true);
    if (!hemi || !sun) return;
    const g = gradeNow(dress.snow);
    meltUniforms.uGain.value.copy(isNight ? yardGain(g, hemi, sun) : WHITE);
    glowAt(isNight ? Math.max(0, Math.min(1, g.pools)) : 0);
  };
  for (const m of [solid, lit]) {
    m.raycast = () => {};
    group.add(m);
  }
  const chimneys = b.plan.homes.filter((q, i) => !q.name.startsWith('Yard far') && facadeLook(q, i).chimney).slice(0, 3).map((q) => { const c = chimneyTop(q); return { x: c.x, y: c.y + YARD_Y, z: c.z }; });
  const { glow: litGeo, pool } = b;
  /** The windows and lanterns at this darkness (0 day .. 1 night). */
  const glowAt = (dark: number): void => {
    if (Math.abs(dark - shownPools) < 0.02) return;
    shownPools = dark;
    if (room.theme === 'court') solidMat.color.copy(VILLAGE_TONE).lerp(COURT_NIGHT, dark);
    if (room.theme === 'garden') solidMat.color.copy(GARDEN_TONE).lerp(GARDEN_NIGHT, dark);
    glowMat.opacity = DAY_GLOW + (NIGHT_GLOW - DAY_GLOW) * dark;
    const col = litGeo.getAttribute('color') as THREE.BufferAttribute;
    const k = room.theme !== 'garden' ? 1 + (NIGHT_POOL - 1) * dark : 1;
    const all = col.array as Float32Array;
    pool.forEach((v, i) => void (all[all.length - pool.length + i] = v * k));
    col.needsUpdate = true;
  };
  const night = (on: boolean): void => {
    isNight = on;
    nextAt = 0; // the next frame reads the clock again
  };
  return { group, chimneys, snow: dress.snow, plan: b.plan, night };
}

function joinTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const [p, q] = [a.getAttribute(name).array as Float32Array, b.getAttribute(name).array as Float32Array];
    const all = new Float32Array(p.length + q.length);
    all.set(p);
    all.set(q, p.length);
    g.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  a.dispose();
  b.dispose();
  return g;
}
