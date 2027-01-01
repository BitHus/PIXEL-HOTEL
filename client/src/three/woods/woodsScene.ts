// THE TOWN PARK AND ITS WOOD, the World (registered for the room shape 'park', shared/src/woodsLayout.ts): one painted ground (paths, meadow
// tones, forest floor, shores and beds of pond and river from a small distance field), the pond garden (outdoors/lakeScene.ts) at the top left,
// the park's own pieces (parkPieces3d.ts: gate, summerhouse, camp fire, crooked tree, mushroom ring), the shared water, and a dense forest merged per 10-cell chunk so the camera and the sun's
// shadow box only draw what they see. Nothing is cut open for the view (25 Dec): behind a tree the doll shows through it (core/avatarXray3d.ts, Place3d.shade); every tree keeps
// its full size (the low saplings on the camera's side are gone: owner 24 Dec, 'mini trees everywhere'). The season is the
// town's (woodsSeason.ts). Draws only; the trees, rocks and patches you use are woodsNodes.ts.
import * as THREE from 'three';
import { treeFade, type ParkTree } from './treeFade.ts';
import { LAKE_POND_DECOR, PARK_RESTS, TOWN_SEASON_TINTS, WOODS, WOODS_PATHS, WOODS_WAYS, woodsBridge, woodsJetty, type PaletteName, type Room } from '@pixel-hotel/shared';
import { GROUND_PAINT_GLSL, PATH_HALF } from '../fx/groundPaint.ts';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import { box, dropFlames, flame, hex, reducedMotion } from '../kit.ts';
import { createSkyBackdrop } from '../fx/skyDome3d.ts';
import { readEffects } from '../core/particles3d.ts';
import { buildPondGarden } from '../outdoors/lakeScene.ts';
import { Fireflies, Flyers, instanced, placeAt } from '../outdoors/outdoorKit.ts';
import { castWith, LEAF_SNOW_GLSL, leafTexture, padUv } from '../nature/foliage.ts';
import { addWood, EVERGREEN, type TriMesh, triGeometry } from '../outdoors/woodlandKit.ts';
import { createSnowfall3d } from '../realm/snowfall3d.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { timberBench } from '../square/streetPieces3d.ts';
import { asLight, createHourGrade, townHour } from '../square/hourGrade.ts';
import type { World } from '../world.ts';
import { addCrookedTree, addParkPieces, gatePillars, roofDrift } from './parkPieces3d.ts';
import { addCryptDoor, addMineDoor, wayDry, wayLights, wayPools } from './parkWays3d.ts';
import { bankEdge, groundY, LAND_PAD, landField, RIVER_Y, riverBank, woodsScatter } from './woodsLand.ts';
import { addBoulder, addFloe, addFlower, addPad, addReed, emptyTri, logPile, mixCol, plankJetty, signpost, stoneBridge } from './woodsModels.ts';
import { createWoodsBirds } from './woodsBirds.ts';
import { addLights } from './woodsLights.ts';
import { seasonGreens, SNOW_CAP_GLSL, snowOn, snowRgb, snowUps, woodsDress, type WoodsDress } from './woodsSeason.ts';

const CHUNK = 10;
/** Snow lies on what faces up more than this (world normal y): a cap on crowns, a dust on the things you use. */
export const SNOW_TREES = 0.46;
export const SNOW_NODES = 0.72;

/** 1 on a leaf, 0 on bark, stone and berries (asked before the season colours the leaves). */
export const leafMask = (col: ArrayLike<number>, from = 0): number[] => {
  const out: number[] = [];
  for (let i = from; i < col.length; i += 3) out.push(col[i + 1]! > col[i]! ? 1 : 0);
  return out;
};

/** Shared by the whole wood: the clock (the materials), the avatar (snow, birds) and the way to the camera (where you stand to chop). */
export interface WoodsUniforms { uT: { value: number }; uMe: { value: THREE.Vector3 }; uToCam: { value: THREE.Vector3 } }

/** The wood's vertex-colour material: leaves sway with their height. */
export function woodsMaterial(u: WoodsUniforms, o: { sway?: number; snow?: number; trees?: 'solid' | 'depth' | 'ghost' } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.88 });
  const sway = o.sway ?? 0.035;
  const snow = o.snow;
  m.customProgramCacheKey = () => `woods3:${sway}:${snow}:${o.trees ?? ''}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = u.uT;
    if (o.trees) {
      // 1 JAN (the dots round the doll read as a speckled grid): a fading tree leaves the solid mesh as a whole and is drawn smoothly see-through by
      // its ghosts (treeGhosts): first its depth, then one layer of colour, so a dense crown is as faint as its trunk.
      sh.vertexShader = 'attribute float aTreeOpacity;\nvarying float vTreeOpacity;\n' + sh.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
  vTreeOpacity = aTreeOpacity;
  if (aTreeOpacity ${o.trees === 'solid' ? '<' : '>='} 0.998) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
      if (o.trees === 'ghost') sh.fragmentShader = 'varying float vTreeOpacity;\n' + sh.fragmentShader
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a = vTreeOpacity;');
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uT;\nvarying vec3 vWoods;\n${snow === undefined ? '' : 'attribute float aUp;\nvarying float vUp;\n'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec4 wp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
    #endif
    wp = modelMatrix * wp;
    float lift = max(0.0, transformed.y - 0.12);
    transformed.x += sin(uT * 1.25 + wp.x * 0.45 + wp.z * 0.3) * lift * ${sway.toFixed(3)};
    transformed.z += sin(uT * 0.95 + wp.z * 0.5 + 1.7) * lift * ${(sway * 0.7).toFixed(3)};
    vWoods = wp.xyz;
${snow === undefined ? '' : '    vUp = aUp;\n'}  }`);
    if (snow !== undefined) sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vUp;\nvarying vec3 vWoods;\n${SNOW_CAP_GLSL}${LEAF_SNOW_GLSL}`)
      // Crowns wear the pillows of their winter picture; plain pieces a cap on what faces up.
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec4 leafS = leafSnow(map, vMapUv);
  diffuseColor.rgb = leafS.a < 0.0 ? mix(diffuseColor.rgb, ${snowRgb()}, snowCap(vUp, vWoods, ${snow.toFixed(2)})) : mix(diffuseColor.rgb, leafS.rgb * ${snowRgb()} * 1.08, leafS.a);
}`);
  };
  return m;
}

const rgb = (c: THREE.Color): string => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;

/** The path's paint with far fewer stones than on the land: a calm park path. */
const CALM_PAINT = GROUND_PAINT_GLSL.replace('mix(0.86, 0.62,', 'mix(0.985, 0.93,');

/** Snow over the painted ground: open drifts with green between them, thin under the trees, the road trodden bare, white banks. */
const snowGround = (): string => `
    float sn = gNoise(p * 0.42 + 3.0) * 0.62 + n1 * 0.26 + n2 * 0.12;
    float bare = mix(0.36, 0.5, smoothstep(0.0, -0.6, shade));
    float edge = smoothstep(${(PATH_HALF + 0.02).toFixed(2)}, ${(PATH_HALF + 0.3).toFixed(2)}, dirtEdge(p, land.r));
    float cov = smoothstep(bare, bare + 0.03, sn) * edge * smoothstep(0.16, 0.22, e);
    float rim = smoothstep(bare - 0.05, bare - 0.02, sn) * edge * smoothstep(0.1, 0.14, e);
    // what still shows is frosted, sleeping grass, not July's lawn
    float awake = smoothstep(${(PATH_HALF - 0.1).toFixed(2)}, ${(PATH_HALF + 0.1).toFixed(2)}, dirtEdge(p, land.r)) * smoothstep(0.38, 0.44, e);
    g = mix(g, mix(vec3(dot(g, vec3(0.3, 0.59, 0.11))) * 1.1, ${rgb(mixCol('forest', 'steel', 0.3))}, 0.5), awake * 0.55);
    g = mix(g, g * vec3(0.72, 0.8, 0.86), rim);
    vec3 snowC = mix(${snowRgb()}, ${rgb(mixCol('silver', 'sky', 0.12))}, smoothstep(0.5, 0.53, gDrift(p * 1.6 + 8.0)) * 0.55);
    g = mix(g, snowC, cov);`;
/** The season's fallen leaves near the trees: small flecks in its colours. */
const fallenGround = (cols: readonly PaletteName[]): string => (cols.length === 0 ? '' : `
    vec2 fc = p * 3.4;
    float fh = gHash(floor(fc) + 71.0);
    vec2 fo = fract(fc) - 0.5 - (vec2(gHash(floor(fc) + 5.0), gHash(floor(fc) + 9.0)) - 0.5) * 0.5;
    vec3 fallen = mix(${rgb(mixCol(cols[0]!, cols[0]!, 0))}, ${rgb(mixCol(cols[1] ?? cols[0]!, cols[0]!, 0))}, step(0.5, gHash(floor(fc) + 33.0)));
    g = mix(g, fallen, step(fh, 0.34 * smoothstep(2.2, 0.0, land.b)) * step(length(fo * vec2(1.0, 1.7)), 0.2) * step(0.45, e));`);

function groundMesh(d: WoodsDress): { mesh: THREE.Mesh; tex: THREE.DataTexture } {
  const f = landField(2);
  const half = new Uint16Array(f.data.length);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(f.data[i]!);
  const tex = new THREE.DataTexture(half, f.w, f.h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const W = WOODS.w + 2 * LAND_PAD;
  const H = WOODS.h + 2 * LAND_PAD;
  // The pond's banks are steeper than the river's: the grid is finer there (both ways, so nothing splits).
  const lines = (fine: number, end: number): number[] => {
    const out = Array.from({ length: Math.round(LAND_PAD * 1.2) }, (_v, i) => -LAND_PAD + i / 1.2);
    for (let v = 0; v < fine; v += 0.5) out.push(v);
    const n = Math.round((end - fine) * 1.2);
    for (let i = 0; i <= n; i++) out.push(fine + ((end - fine) * i) / n);
    return out;
  };
  const xs = lines(WOODS.pond.w, WOODS.w + LAND_PAD);
  const zs = lines(WOODS.pond.h, WOODS.h + LAND_PAD);
  const geo = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = xs[i % xs.length]!;
    const z = zs[Math.floor(i / xs.length)]!;
    p.setXYZ(i, x, groundY(x, z), z);
  }
  geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
  m.customProgramCacheKey = () => `woods-ground:${d.snow}:${d.season}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLand = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWoods;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoods = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWoods;\nuniform sampler2D uLand;\n${CALM_PAINT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vWoods.xz;
    vec4 land = texture2D(uLand, (p + ${LAND_PAD.toFixed(1)}) / vec2(${W.toFixed(1)}, ${H.toFixed(1)}));
    float n1 = gNoise(p * 2.1);
    float n2 = gNoise(p * 6.3 + 5.0);
    vec3 g = ${rgb(mixCol('green', 'lime', 0.62))} * meadowTone(p);
    // short blades: small upright flecks, two tones
    vec2 b = p * vec2(5.2, 3.6);
    float bh = gHash(floor(b) + 7.0);
    vec2 bl = fract(b) - 0.5;
    g *= 1.0 + (step(0.8, bh) - step(bh, 0.17) * 0.8) * 0.15 * step(abs(bl.x), 0.13) * step(abs(bl.y), 0.34) * 0.5;
    // under the trees: dark earth and needles, a crisp ragged edge
    float shade = land.b + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.3;
    vec3 wood = mix(${rgb(mixCol('forest', 'pine', 0.35))}, ${rgb(mixCol('walnut', 'forest', 0.55))}, step(0.56, gNoise(p * 1.1 + 40.0)) * 0.6) * (0.86 + 0.22 * n2);
    g = mix(g, g * vec3(0.62, 0.74, 0.66), smoothstep(0.5, 0.42, shade));
    g = mix(g, wood, smoothstep(-0.2, -0.32, shade));
    g = dirtPath(g, p, land.r);
    // a little cooler than the land's path: trodden ochre, not orange
    g = mix(g, vec3(dot(g, vec3(0.3, 0.59, 0.11))), dirtK(p, land.r) * 0.2);
    // the bank: a dark turf lip, sand, wet sand, the bed
    float e = land.g + (n1 - 0.5) * 0.24;
    g = mix(g, ${rgb(mixCol('walnut', 'oak', 0.35))} * (0.9 + 0.2 * n2), smoothstep(0.44, 0.38, e));
    g = mix(g, ${rgb(mixCol('sand', 'cream', 0.45))} * (0.8 + 0.14 * step(0.5, n2)), smoothstep(0.27, 0.2, e));
    g = mix(g, ${rgb(mixCol('oak', 'tan', 0.35))}, smoothstep(-0.05, -0.35, e));
    g = mix(g, ${rgb(mixCol('walnut', 'slate', 0.5))}, smoothstep(-0.6, -1.5, e));
${d.snow ? snowGround() : fallenGround(TOWN_SEASON_TINTS[d.season].fallen)}
    diffuseColor.rgb = g;
  }`);
  };
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  mesh.name = 'woods-ground';
  return { mesh, tex };
}

function riverMesh(): THREE.BufferGeometry {
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  const S = 0.75;
  for (let z = 20; z < 44; z += S) for (let x = -LAND_PAD; x < WOODS.w + LAND_PAD; x += S) {
    const c = [[x, z], [x, z + S], [x + S, z + S], [x + S, z]] as const;
    const e = c.map(([a, b]) => riverBank(a, b));
    if (Math.min(...e) > 0.3) continue;
    const at = pos.length / 3;
    c.forEach(([a, b], k) => {
      pos.push(a, RIVER_Y, b);
      edge.push(e[k]!);
    });
    idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** The two materials a fading tree is drawn with: its depth, then its colour. */
export function treeGhostMaterials(u: WoodsUniforms, o: { sway: number; snow?: number }): [THREE.Material, THREE.Material] {
  const [depth, ghost] = [woodsMaterial(u, { ...o, trees: 'depth' }), woodsMaterial(u, { ...o, trees: 'ghost' })];
  depth.transparent = ghost.transparent = true;
  depth.colorWrite = ghost.depthWrite = false;
  return [depth, ghost];
}

/** Hangs a tree mesh's see-through copies under it (same geometry, same places); treeFade shows them only while one of its trees fades. */
export function treeGhosts(mesh: THREE.Mesh, mats: readonly THREE.Material[]): THREE.Mesh[] {
  return mats.map((m, i) => {
    let g: THREE.Mesh;
    if (mesh instanceof THREE.InstancedMesh) {
      const many = new THREE.InstancedMesh(mesh.geometry, m, 0);
      many.instanceMatrix = mesh.instanceMatrix;
      many.count = mesh.count;
      g = many;
    } else g = new THREE.Mesh(mesh.geometry, m);
    g.name = `${mesh.name}-fade`;
    g.visible = false;
    g.frustumCulled = mesh.frustumCulled;
    g.receiveShadow = i === 1;
    g.renderOrder = 5 + i; // after the water and the light pools, so those show through too
    g.raycast = () => {};
    mesh.add(g);
    return g;
  });
}

/** What the place (woods3d.ts) reaches of the World it stands in. */
export interface WoodsView {
  /** Run after both player position and camera direction are current. */
  fades: Set<ReturnType<typeof treeFade>>;
  /** The ground in the middle of the picture and how far from it something can still be seen (cells). */
  centre: { x: number; z: number; r: number };
  group: THREE.Group; uniforms: WoodsUniforms; dress: WoodsDress; dark(): number }
let view: WoodsView | null = null;
export const woodsView3d = (): WoodsView | null => view;

export function buildParkWorld(dress: WoodsDress = woodsDress()): World {
  const group = new THREE.Group();
  group.name = 'town-park';
  const uniforms: WoodsUniforms = {
    uT: { value: 0 },
    uMe: { value: new THREE.Vector3(WOODS.arrival.x, 0.62, WOODS.arrival.y) },
    uToCam: { value: new THREE.Vector3(1, 1, 1).normalize() },
  };
  createSkyBackdrop(group, -9);
  const ground = groundMesh(dress);
  group.add(ground.mesh);
  /** The flat ground you tap (never drawn). */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WOODS.w, WOODS.h).rotateX(-Math.PI / 2).translate(WOODS.w / 2, 0, WOODS.h / 2), new THREE.MeshBasicMaterial());
  floor.visible = false;
  group.add(floor);

  const look = createWaterLook(
    { key: 'woods', vDecl: 'attribute float aEdge;\nvarying float vEdge;', vBody: 'vEdge = aEdge;', fDecl: 'varying float vEdge;', fBody: 'wShore = max(-vEdge + 0.08, 0.0);\n    wDeep = clamp((-vEdge - 0.15) / 1.7, 0.0, 1.0);\n    wStreak = 0.2;' },
    { tone: 'clear', foam: 0.2 },
  );
  look.setCalm(reducedMotion());
  const river = tagWater(new THREE.Mesh(riverMesh(), look.material));
  river.renderOrder = 1;
  river.receiveShadow = true;
  group.add(river);

  // ---------- the forest, merged per chunk ----------
  const s = woodsScatter();
  const tall = new Map<string, TriMesh>();
  const trees = new Map<TriMesh, ParkTree[]>();
  const fades: WoodsView['fades'] = new Set();
  function recordTree(t: TriMesh, from: number): void {
    const box = new THREE.Box3();
    const point = new THREE.Vector3();
    for (let i = from; i < t.pos.length; i += 3) box.expandByPoint(point.fromArray(t.pos, i));
    let list = trees.get(t);
    if (!list) trees.set(t, list = []);
    list.push({ box, start: from / 3, end: t.pos.length / 3 });
  }
  const low = new Map<string, TriMesh>();
  // The low growth is light: bigger pieces, fewer draw calls.
  const chunk = (m: Map<string, TriMesh>, x: number, z: number): TriMesh => {
    const size = m === low ? CHUNK * 2 : CHUNK;
    const k = `${Math.floor(x / size)},${Math.floor(z / size)}`;
    let t = m.get(k);
    if (!t) m.set(k, (t = emptyTri()));
    return t;
  };
  // Every tree its own green: some to the yellow, some to the blue (the kit has one green a kind).
  const tinted = (t: TriMesh, from: number, k: number): void => {
    for (let i = from; i < t.col.length; i += 3) {
      t.col[i]! *= 1 + 0.55 * k;
      t.col[i + 1]! *= 1 + 0.1 * k;
      t.col[i + 2]! *= 1 - 0.4 * k;
    }
  };
  /** The plain bodies that throw a tall mesh's shadow. */
  const shadeOf = new Map<TriMesh, TriMesh>();
  const shades = (t: TriMesh): TriMesh => {
    let s2 = shadeOf.get(t);
    if (!s2) shadeOf.set(t, (s2 = emptyTri()));
    return s2;
  };
  /** Snow: how much each corner of a tall mesh faces up. */
  const ups = new Map<TriMesh, number[]>();
  const snowed = (t: TriMesh, spruce = false): void => {
    if (!dress.snow) return;
    let f = ups.get(t);
    if (!f) ups.set(t, (f = []));
    f.push(...snowUps(t.nrm, t.col, spruce, f.length * 3));
  };
  for (const g of s.growth) {
    const t = chunk(tall, g.x, g.z);
    const from = t.col.length;
    addWood(t, g.kind, g.v, g.x, g.y, g.z, g.yaw, g.s, g.tone * 1.1, g.far ? 'far' : 'near');
    if (!['bush', 'berry', 'bloom', 'fern'].includes(g.kind)) recordTree(t, from);
    addWood(shades(t), g.kind, g.v, g.x, g.y, g.z, g.yaw, g.s, 1, 'shade');
    const leaf = leafMask(t.col, from);
    tinted(t, from, Math.max(-0.6, Math.min(1, 0.75 * Math.sin(g.x * 0.33 + g.z * 0.21) + 1.5 * (g.yaw / 6.28 - 0.5))));
    if (!EVERGREEN.has(g.kind)) seasonGreens(t.col, from, dress);
    // Autumn: every tree its own turn, from rust to gold (one orange for all reads as a wall).
    if (dress.season === 'autumn' && !EVERGREEN.has(g.kind)) {
      const gold = 0.55 + 1.15 * ((g.yaw * 5.3) % 1);
      leaf.forEach((on, i) => { if (on) t.col[from + i * 3 + 1]! *= gold; });
    }
    snowed(t, EVERGREEN.has(g.kind));
  }
  s.boulders.forEach((b, i) => {
    const t = chunk(tall, b.x, b.z);
    addBoulder(t, b.x, b.y, b.z, b.k, i % 9);
    addBoulder(shades(t), b.x, b.y, b.z, b.k * 0.97, i % 9);
    snowed(t);
  });
  // The crooked tree stands with the forest's trees (same mesh).
  {
    const { x, y: z } = WOODS.crooked;
    const t = chunk(tall, x, z);
    const from = t.pos.length;
    addCrookedTree(t);
    recordTree(t, from);
    addCrookedTree(shades(t));
    snowed(t);
  }
  // Under snow the meadow is thin and frosted, no flowers, and small ice floes lie where the lily pads were.
  const frost = (t: TriMesh, from: number, k: number): void => {
    const w = new THREE.Color(hex('white'));
    for (let i = from; i < t.col.length; i += 3) {
      t.col[i]! += (w.r - t.col[i]!) * k;
      t.col[i + 1]! += (w.g - t.col[i + 1]!) * k;
      t.col[i + 2]! += (w.b - t.col[i + 2]!) * k;
    }
  };
  s.grass.forEach((g, i) => {
    if (dress.snow && i % 5 > 1) return;
    const t = chunk(low, g.x, g.z);
    const from = t.col.length;
    addWood(t, g.kind, g.v, g.x, g.y, g.z, g.yaw, g.s * (dress.snow ? 0.8 : 1), g.tone * 1.18);
    if (dress.snow) frost(t, from, 0.22);
  });
  if (!dress.snow) for (const f of s.flowers) addFlower(chunk(low, f.x, f.z), f.x, f.z, f.k);
  for (const r of s.reeds) addReed(chunk(low, r.x, r.z), r.x, r.y, r.z, r.k);
  for (const p of s.pads) {
    const t = chunk(low, p.x, p.z);
    if (dress.snow) addFloe(t, p.x, p.y, p.z, p.k);
    else addPad(t, p.x, p.y, p.z, p.k);
  }
  const treeLook = { sway: reducedMotion() ? 0 : 0.03, ...(dress.snow ? { snow: SNOW_TREES } : {}) };
  const leaves = woodsMaterial(uniforms, { trees: 'solid', ...treeLook });
  const ghosts = treeGhostMaterials(uniforms, treeLook);
  const blades = woodsMaterial(uniforms, { sway: reducedMotion() ? 0 : 0.12 });
  for (const [map, m, shadow] of [[tall, leaves, true], [low, blades, false]] as const) for (const t of map.values()) {
    const seen = t.pos.length / 3;
    const cast = shadeOf.get(t);
    // The shadow bodies lie behind the drawn ones in the same geometry: no draw call more, a tenth of the triangles in the shadow map.
    if (cast) {
      const uv = padUv(t);
      for (const [to, from] of [[t.pos, cast.pos], [t.nrm, cast.nrm], [t.col, cast.col], [uv, padUv(cast)]] as const) for (const v of from) to.push(v);
      const u = ups.get(t);
      if (u) while (u.length < t.pos.length / 3) u.push(0);
    }
    const geo = triGeometry(t);
    const up = ups.get(t);
    if (shadow && up) geo.setAttribute('aUp', new THREE.Float32BufferAttribute(up, 1));
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = shadow;
    if (cast) castWith(mesh, seen, t.pos.length / 3 - seen);
    mesh.receiveShadow = true;
    mesh.name = shadow ? 'woods-trees' : 'woods-grass';
    if (shadow) fades.add(treeFade(geo, trees.get(t) ?? [], { open: true, ghosts: treeGhosts(mesh, ghosts) }));
    group.add(mesh);
  }
  // Loose flat stones beside the paths (one instanced mesh).
  const stones: THREE.Matrix4[] = [];
  const stoneCols: string[] = [];
  WOODS_PATHS.forEach((line, n) => line.forEach(([x, z], i) => {
    if (i % 3 || bankEdge(x, z) < 1 || x < -8 || x > WOODS.w + 6) return;
    const side = (i + n) % 2 ? 1 : -1;
    const next = line[Math.min(i + 1, line.length - 1)]!;
    const a = Math.atan2(next[1] - z, next[0] - x) + Math.PI / 2;
    const r = 0.1 + ((i * 7 + n) % 5) * 0.022;
    const [sx, sz] = [x + Math.cos(a) * side * 1.02, z + Math.sin(a) * side * 1.02];
    if (Math.max(Math.abs(sx - WOODS.gazebo.x), Math.abs(sz - WOODS.gazebo.y)) < 2 || Math.hypot(sx - WOODS.fire.x, sz - WOODS.fire.y) < 0.9) return; // not on the summerhouse floor, not in the fire
    stones.push(placeAt(sx, 0.02, sz, r * 1.3, r * 0.7, r, i));
    stoneCols.push(i % 2 ? hex('steel') : hex('silver'));
  }));
  group.add(instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95 }), stones, stoneCols, false));

  // ---------- made by hands: the bridge, the jetty, signs, a log pile, lanterns on the road ----------
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: new THREE.Color(hex('orange')).lerp(new THREE.Color(hex('gold')), 0.35), emissiveIntensity: 0.3, roughness: 0.4 });
  /** The crypt's lanterns burn cold. */
  const cold = new THREE.MeshStandardMaterial({ color: hex('cyan'), emissive: new THREE.Color(hex('cyan')), emissiveIntensity: 0.3, roughness: 0.4 });
  const built = new THREE.Group();
  const bridge = woodsBridge();
  const jetty = woodsJetty();
  built.add(stoneBridge(bridge, RIVER_Y), plankJetty(jetty, -1.1));
  const [tx, tz] = [WOODS.exits.town.c - 1.5, WOODS.exits.town.r - 0.6];
  const [lx, lz] = [WOODS.exits.land.c - 1.6, WOODS.exits.land.r - 0.62];
  built.add(signpost(tx, tz, 0), signpost(lx, lz, 0), logPile(18.4, 46.2, 0.5), logPile(37.2, 46.6, -0.3));
  for (const r of PARK_RESTS) if (r.kind === 'bench') {
    const b = new THREE.Group();
    b.position.set(r.x, 0, r.z);
    b.rotation.y = r.yaw;
    timberBench(b, 1.34, 0.44);
    built.add(b);
  }
  mergeStatic(built, { palette: true });
  if (dress.snow) snowOn(built, 0.95, glass);
  group.add(built);
  const pieces = emptyTri();
  const lit = emptyTri();
  addParkPieces(pieces, lit);
  // The bridge's two lanterns stand on its posts, the signposts' hang from their short arm.
  addLights(pieces, lit, [
    { kind: 'lantern', x: bridge.c - 0.2, y: 0.84, z: bridge.r + bridge.h - 0.35, yaw: 0 }, { kind: 'lantern', x: bridge.c + bridge.w + 0.2, y: 0.84, z: bridge.r + 0.35, yaw: 0 },
    ...[[tx, tz], [lx, lz]].map(([x, z]) => ({ kind: 'lantern' as const, x: x! - 0.4, y: 0.64, z: z!, yaw: 0, size: 0.78 })),
  ]);
  const pieceGeo = triGeometry(pieces);
  if (dress.snow) {
    // The wind has swept the summerhouse: its red tiles show between the drifts.
    const up = snowUps(pieces.nrm, pieces.col, false).map((u, i) => u * roofDrift(pieces.pos[i * 3]!, pieces.pos[i * 3 + 1]!, pieces.pos[i * 3 + 2]!));
    pieceGeo.setAttribute('aUp', new THREE.Float32BufferAttribute(up, 1));
  }
  const pieceMat = woodsMaterial(uniforms, { sway: 0, ...(dress.snow ? { snow: SNOW_NODES } : {}) });
  const stands = new THREE.Mesh(pieceGeo, pieceMat);
  stands.castShadow = stands.receiveShadow = true;
  stands.name = 'park-pieces';
  const icy = emptyTri();
  // The mine and the crypt, each its own mesh: drawn only when you are near.
  for (const w of WOODS_WAYS) {
    const t = emptyTri();
    (w === 'mine' ? addMineDoor : addCryptDoor)(t);
    addLights(t, w === 'mine' ? lit : icy, wayLights(w));
    const geo = triGeometry(t);
    if (dress.snow) geo.setAttribute('aUp', new THREE.Float32BufferAttribute(snowUps(t.nrm, t.col, false).map((u, i) => (wayDry(w, t.pos[i * 3]!, t.pos[i * 3 + 1]!, t.pos[i * 3 + 2]!) ? 0 : u)), 1));
    const door = new THREE.Mesh(geo, pieceMat);
    door.castShadow = door.receiveShadow = true;
    door.name = `park-${w}`;
    group.add(door);
  }
  const panes = new THREE.Mesh(triGeometry(lit), glass);
  panes.name = 'park-glass';
  group.add(stands, panes, new THREE.Mesh(triGeometry(icy), cold));
  flame(group, WOODS.fire.x, 0.16, WOODS.fire.y, 0.34);
  const garden = buildPondGarden(dress.snow);
  group.add(garden.group);
  const flakes = dress.snow ? createSnowfall3d(group) : null;
  flakes?.setOn(readEffects() === 'full' && !reducedMotion());

  // Warm pools under the lanterns (one instanced mesh, only seen as it gets dark).
  const poolTex = (() => {
    const N = 32;
    const d = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = Math.max(0, 1 - Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2));
      d.set([255, dress.snow ? 150 : 190, dress.snow ? 60 : 105, Math.round(255 * k * k)], (j * N + i) * 4);
    }
    const t = new THREE.DataTexture(d, N, N);
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  })();
  const poolMat = asLight(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, opacity: 0 }));
  const pondLamps = LAKE_POND_DECOR.filter((d) => d.kind === 'lantern').map((d) => [d.x / 32, d.y / 32] as const);
  const ways = wayPools();
  const lamps = [...WOODS.lamps, ...pondLamps, ...gatePillars().map((p) => [p.x - 0.7, p.z] as const), ...[0, 0].map(() => [WOODS.fire.x, WOODS.fire.y] as const), [WOODS.gazebo.x, WOODS.gazebo.y], ...ways.warm, ...ways.cold, [tx, tz], [lx, lz], [bridge.c - 0.2, bridge.r + bridge.h - 0.35], [bridge.c + bridge.w + 0.2, bridge.r + 0.35]] as const;
  const pools = instanced(new THREE.PlaneGeometry(5.2, 5.2).rotateX(-Math.PI / 2), poolMat, lamps.map(([x, z]) => placeAt(x, 0.05, z)), lamps.map((l) => (l[0] === WOODS.fire.x ? '#ffa04a' : ways.cold.some((c) => c === l) ? '#5fc8ff' : '#ffe3bd')), false);
  pools.receiveShadow = false;
  pools.renderOrder = 2;
  group.add(pools);

  const moths = new Flyers([{ x: 22, z: 45 }, { x: 28, z: 9 }, { x: 13, z: 23 }, { x: 24, z: 17 }, { x: 39, z: 40 }], [hex('butter'), hex('orchid'), hex('white')], 2, 0.8);
  const flies = new Flyers([{ x: 9, z: 34 }, { x: 30, z: 30 }], [hex('cyan')], 1.6, 0.35, 'dragonfly');
  const glow = [new Fireflies({ x0: 18, z0: 37, x1: 31, z1: 48 }, 16, 3), new Fireflies({ x0: 0, z0: 2, x1: 17, z1: 24 }, 18, 4), new Fireflies({ x0: 19, z0: 3, x1: 34, z1: 25 }, 14, 5), new Fireflies({ x0: 32, z0: 47, x1: 37, z1: 52 }, 10, 6)];
  group.add(moths.group, flies.group, ...glow.map((g) => g.group));

  const birds = createWoodsBirds();
  group.add(birds.group);

  // The hour of the day is the town's (the same clock, so the road from town never jumps to another time).
  const grade = createHourGrade(group, townHour, dress.snow);
  const me: WoodsView = { centre: { x: WOODS.arrival.x, z: WOODS.arrival.y, r: 99 }, group, uniforms, fades, dress, dark: () => grade.dark };
  view = me;
  group.addEventListener('removed', () => {
    grade.restore();
    look.dispose();
    ground.tex.dispose();
    poolTex.dispose();
    birds.dispose();
    dropFlames(group);
    flakes?.dispose();
    if (view === me) view = null;
  });

  let last = -1;
  let fadeDt = 1;
  const toCam = new THREE.Vector3();
  return {
    group,
    floor: [floor],
    openAir: true,
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway() {},
    animate(t) {
      const dt = last < 0 ? 0 : Math.min(0.25, Math.max(0, t - last));
      fadeDt = last < 0 || reducedMotion() ? 1 : dt;
      grade.update(dt);
      last = t;
      if (!reducedMotion()) uniforms.uT.value = t;
      look.update(t);
      const dark = grade.dark;
      look.setNight(dark);
      garden.update(t, dark);
      flakes?.update(dt, t, uniforms.uMe.value);
      glass.emissiveIntensity = 0.3 + 1.1 * dark;
      cold.emissiveIntensity = 0.3 + 1.1 * dark;
      poolMat.opacity = (dress.snow ? 0.34 : 0.5) * dark; // snow is bright already: more would burn out
      pools.visible = dark > 0.02;
      birds.update(t, dt, uniforms.uMe.value, dark, reducedMotion());
      const day = dark < 0.5;
      moths.group.visible = flies.group.visible = day && !dress.snow;
      if (moths.group.visible) {
        moths.update(t);
        flies.update(t);
      }
      for (const g of glow) {
        g.group.visible = !day && !dress.snow;
        if (g.group.visible) g.update(t);
      }
    },
    cull(camera) {
      camera.getWorldDirection(toCam);
      uniforms.uToCam.value.copy(toCam).negate();
      for (const fade of fades) fade(uniforms.uMe.value, uniforms.uToCam.value, fadeDt);
      if (!(camera instanceof THREE.OrthographicCamera) || toCam.y > -0.1) return;
      const down = -camera.position.y / toCam.y;
      const half = Math.hypot((camera.right - camera.left) / 2, (camera.top - camera.bottom) / 2 / -toCam.y) / camera.zoom;
      Object.assign(me.centre, { x: camera.position.x + toCam.x * down, z: camera.position.z + toCam.z * down, r: half + 3 });
    },
  };
}
