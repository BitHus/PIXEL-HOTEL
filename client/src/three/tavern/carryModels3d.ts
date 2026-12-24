// 3D CARRY MODELS (artist, 3 Dec; ROADMAP NEXT 6): the mugs, plates and the waiter's tray in the chunky style (docs/ART-FURNITURE-3D.md CH1-CH8).
// SAME-MODEL RULE (owner 4 Dec): a drink is built from the SAME charm parts as its bag icon (fx/drinkCharms3d.ts + DRINK_CHARMS in
// fx/iconBakeList.ts: glass mug for ale / beer / stout / porter, wooden mug for cider, goblet for wine and mead, flask for the tonic, the
// drink's mark, the cask-tier bands and seal), at a lower segment count (withCharmDetail) so it stays a 500-triangle surface prop.
// A dish gets a bowl (soup colour, chunks, a steam wisp) or a plate with its shape (pie, skewers, fish, roast lumps, else a heap).
// Everything that is the drink or the food (and its steam) is marked `contents`, so an empty leftover hides just that (setCarryEmpty);
// a glass whose body IS the drink shows a see-through glass shell instead. Sizes: a mug ~0.26 high (CH6 1.3x), a plate 0.4 wide, the tray 0.8 x 0.56.
import * as THREE from 'three';
import { BIG_TRAY_MAX, getDrinkType, getMaterialType, isDrinkId, isMaterialId, isPaletteName, paletteColor, type MaterialId, type PaletteName } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { C as CHARM, type Part, type Ramp, withCharmDetail } from '../fx/charmGeo.ts';
import { DRINK_HANDLE_ANGLE, drinkCharmLayers, type DrinkTier } from '../fx/drinkCharms3d.ts';
import { DRINK_CHARMS } from '../fx/iconBakeList.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../kit.ts';
import { fitsHouse, houseMaterial, houseVertices } from '../room/houseMaterial.ts';
import { clusterShape, paletteFinish, SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';

export type DrinkVessel = 'glass' | 'pint' | 'goblet' | 'flask';
export type DishShape = 'bowl' | 'pie' | 'skewer' | 'fish' | 'roast' | 'heap';

/** The plain drink an aged / vintage / reserve tier ripens from (the id itself for a plain drink). */
function drinkBase(id: MaterialId): string {
  if (!isDrinkId(id)) return id;
  try {
    return getDrinkType(id).baseId ?? id;
  } catch {
    return id;
  }
}

/** The bag icon's charm of a drink: vessel, mark and ramp (DRINK_CHARMS); a drink without one gets a plain glass mug in its colour. */
export function drinkCharmOf(id: MaterialId): { vessel: DrinkVessel; mark: string; ramp: Ramp } {
  const c = DRINK_CHARMS[drinkBase(id)];
  if (c) return { vessel: c[0] as DrinkVessel, mark: c[1], ramp: c[2] };
  const col = isMaterialId(id) ? itemColor(id) : CHARM.amber;
  return { vessel: 'glass', mark: 'none', ramp: { d: col, m: col, l: CHARM.butter, a: CHARM.white } };
}

/** The vessel of a drink: the SAME as its bag icon (glass mug, wooden mug, goblet or flask). */
export function drinkVessel(id: MaterialId): DrinkVessel {
  return drinkCharmOf(id).vessel;
}

/** The dish shape: the bowl icon = a bowl; on a plate by its name (pie / tart, skewer, perch / fish / eel is a pie, roast / roots / turnip). */
export function dishShape(id: MaterialId): DishShape {
  if (!isMaterialId(id)) return 'heap';
  const m = getMaterialType(id);
  if (m.icon.shape === 'bowl') return 'bowl';
  const name = m.name.toLowerCase();
  if (name.includes('pie') || name.includes('tart')) return 'pie';
  if (name.includes('skewer')) return 'skewer';
  if (name.includes('perch') || name.includes('fish')) return 'fish';
  if (name.includes('roast') || name.includes('root') || name.includes('turnip')) return 'roast';
  return 'heap';
}

/** The ripening tier of a drink ('' for a plain one). */
export function drinkTier(id: MaterialId): string {
  if (!isDrinkId(id)) return '';
  try {
    return getDrinkType(id).tier ?? '';
  } catch {
    return '';
  }
}

/**
 * Where n (1..BIG_TRAY_MAX) items sit on the tray (x, z in tray space): one in the middle, two side by side, three as a triangle (two
 * back, one front); D22 BIG TRAY: four as a diamond (left, back, right, front), five staggered (three back, two front in the gaps).
 */
export function trayLayout(n: number): { x: number; z: number }[] {
  if (n <= 1) return [{ x: 0, z: 0 }];
  if (n === 2) return [{ x: -0.18, z: 0 }, { x: 0.18, z: 0 }];
  if (n === 3) return [{ x: -0.21, z: -0.09 }, { x: 0.21, z: -0.09 }, { x: 0, z: 0.13 }];
  if (n === 4) return [{ x: -0.225, z: 0 }, { x: 0, z: -0.12 }, { x: 0.225, z: 0 }, { x: 0, z: 0.12 }];
  return [{ x: -0.21, z: -0.065 }, { x: 0, z: -0.065 }, { x: 0.21, z: -0.065 }, { x: -0.105, z: 0.12 }, { x: 0.105, z: 0.12 }];
}

/** D22 BIG TRAY: the footprint radius each spot of a crowded layout (4 or 5 items) leaves; 3 or fewer use the plain trayScale. */
export const TRAY_SLOT_R: Readonly<Record<number, number>> = { 4: 0.118, 5: 0.104 };
/** The open deck inside the tray's rim (oval half-axes x, z): every item's footprint stays inside it. */
export const TRAY_DECK_HALF = { x: 0.347, z: 0.243 } as const;

/** The footprint of an item's model at scale 1, seen from above: its centre (a mug's handle pulls it to +x) and radius (the larger half side), measured once per item. */
const footprints = new Map<string, { cx: number; cz: number; r: number }>();
export function carryFootprint(item: MaterialId): { cx: number; cz: number; r: number } {
  let f = footprints.get(item);
  if (!f) {
    const b = new THREE.Box3().setFromObject(bakedCarryModel(item));
    f = { cx: (b.min.x + b.max.x) / 2, cz: (b.min.z + b.max.z) / 2, r: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 };
    footprints.set(item, f);
  }
  return f;
}

/**
 * The scale of an item on the tray (dishes a bit smaller, so three plates fit the 0.8 x 0.56 tray). With `n` 4 or 5 items (the big tray)
 * an item shrinks just enough to fit its spot (TRAY_SLOT_R), never grows: mugs stay near full size, plates get smaller.
 */
export function trayScale(item: MaterialId, n = 1): number {
  const base = isDrinkId(item) ? 1 : 0.8;
  const slot = TRAY_SLOT_R[Math.min(n, BIG_TRAY_MAX)];
  return slot === undefined ? base : Math.min(base, slot / carryFootprint(item).r);
}

/** The top of the tray's deck (items stand here). */
export const TRAY_DECK_Y = 0.05;

// ---- small cached materials and part helpers ----
const own = new Map<string, THREE.Material>();
function solid(hex: string, rough = 0.6, glow = 0): THREE.Material {
  const key = `${hex}:${rough}:${glow}`;
  let m = own.get(key);
  if (!m) {
    const s = new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
    if (glow > 0) {
      s.emissive = new THREE.Color(hex);
      s.emissiveIntensity = glow;
    }
    m = s;
    own.set(key, m);
  }
  return m;
}
let steamMat: THREE.Material | null = null;
function steam(): THREE.Material {
  steamMat ??= new THREE.MeshBasicMaterial({ color: paletteColor('white'), transparent: true, opacity: 0.5, depthWrite: false });
  return steamMat;
}
type C = PaletteName | THREE.Material;
const mm = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

function put(p: THREE.Object3D, geo: THREE.BufferGeometry, c: C, x: number, y: number, z: number, contents = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mm(c));
  mesh.position.set(x, y, z);
  mesh.castShadow = c !== steamMat;
  if (contents) mesh.userData.contents = true;
  p.add(mesh);
  return mesh;
}
/** A cylinder, y = its bottom. */
const cy = (p: THREE.Object3D, rt: number, rb: number, h: number, c: C, y: number, sides = 10, x = 0, z = 0, contents = false): THREE.Mesh =>
  put(p, new THREE.CylinderGeometry(rt, rb, h, sides), c, x, y + h / 2, z, contents);
/** A smooth low ball centred at (x, y, z). */
const sp = (p: THREE.Object3D, r: number, c: C, x: number, y: number, z: number, contents = false, w = 8, h = 5): THREE.Mesh =>
  put(p, new THREE.SphereGeometry(r, w, h), c, x, y, z, contents);
/** A flat ring lying down (rims, bands). */
function ring(p: THREE.Object3D, r: number, t: number, c: C, y: number): void {
  const m = put(p, new THREE.TorusGeometry(r, t, 4, 12), c, 0, y, 0);
  m.rotation.x = Math.PI / 2;
}
/** A soft wisp of steam above a hot dish (two puffs, see-through). */
function wisp(p: THREE.Object3D, y: number): void {
  sp(p, 0.045, steam(), -0.02, y, 0, true, 6, 4);
  sp(p, 0.032, steam(), 0.025, y + 0.07, -0.01, true, 6, 4);
}

function accentOf(item: MaterialId, fallback: string): string {
  if (!isMaterialId(item)) return fallback;
  const c = getMaterialType(item).icon.colors[1];
  return c && isPaletteName(c) ? paletteColor(c) : fallback;
}

// ---- drinks ----
/** SAME-MODEL RULE: the carried drink uses this share of the bake's segment counts (the 500-triangle surface prop budget, CH8). */
const CARRY_DETAIL = 0.2;
/** Fit (world units): a carried drink stands CARRY_H high, wider if it would be narrower than CARRY_MIN_W, never over CARRY_MAX_H. */
const CARRY_H = 0.26;
const CARRY_MIN_W = 0.22;
const CARRY_MAX_H = 0.31;
let shellMat: THREE.Material | null = null;
/** The see-through glass an EMPTY glass shows where the drink was (the drink IS the glass body in the charm). */
function glassShell(): THREE.Material {
  shellMat ??= new THREE.MeshStandardMaterial({ color: CHARM.silver, roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false });
  return shellMat;
}
/** One charm part as a mesh (geometry, place, turn and scale as the bake draws it). */
function charmMesh(p: THREE.Object3D, part: Part, m: THREE.Material, contents: boolean): THREE.Mesh {
  const mesh = new THREE.Mesh(part.geo, m);
  if (part.p) mesh.position.set(...part.p);
  if (part.r) mesh.rotation.set(...part.r);
  if (part.s) mesh.scale.set(...part.s);
  mesh.castShadow = true;
  if (contents) mesh.userData.contents = true;
  p.add(mesh);
  return mesh;
}

function drink(g: THREE.Group, item: MaterialId): void {
  const { vessel, mark, ramp } = drinkCharmOf(item);
  const tier = (drinkTier(item) || 'fresh') as DrinkTier;
  const layers = withCharmDetail(CARRY_DETAIL, () => drinkCharmLayers(vessel, mark, tier, ramp));
  const glow = item.startsWith('glowcap') ? 0.2 : 0;
  const inner = new THREE.Group();
  // The drink IS the glass body (ramp m, and d except on the flask where d is the cork and foot); the foam is ramp a.
  const isDrink = (c: string): boolean => c === ramp.m || (vessel !== 'flask' && c === ramp.d);
  for (const part of layers.vessel) {
    const body = isDrink(part.c);
    const foamy = !body && ramp.a !== undefined && part.c === ramp.a;
    const mesh = charmMesh(inner, part, solid(part.c, body ? 0.35 : 0.5, body ? glow : 0), foamy);
    // An empty glass keeps its shape: the body swaps to see-through glass (setCarryEmpty), no extra triangles.
    if (body) mesh.userData.glass = { full: mesh.material, empty: glassShell() };
  }
  for (const part of layers.mark) charmMesh(inner, part, solid(part.c, 0.6), true);
  for (const part of layers.tier) charmMesh(inner, part, solid(part.c, 0.4), false);
  // The handle to +x (the carry contract), then fit and stand on y = 0.
  inner.rotation.y = -DRINK_HANDLE_ANGLE;
  g.add(inner);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const s = Math.min(CARRY_MAX_H / size.y, Math.max(CARRY_H / size.y, CARRY_MIN_W / size.x));
  inner.scale.setScalar(s);
  inner.position.y = -box.min.y * s;
}

// ---- dishes ----
function dish(g: THREE.Group, item: MaterialId): void {
  const col = itemColor(item);
  const food = solid(col, 0.7);
  const acc = solid(accentOf(item, paletteColor('cream')), 0.7);
  const shape = dishShape(item);
  if (shape === 'bowl') {
    // An oak bowl with a tan rim, the soup to the brim, two chunks and a steam wisp.
    cy(g, 0.085, 0.07, 0.03, 'walnut', 0);
    cy(g, 0.15, 0.09, 0.09, 'oak', 0.03);
    ring(g, 0.145, 0.02, mat('tan'), 0.12);
    cy(g, 0.132, 0.132, 0.01, food, 0.11, 14, 0, 0, true);
    sp(g, 0.04, acc, -0.04, 0.126, -0.02, true).scale.y = 0.6;
    sp(g, 0.032, acc, 0.05, 0.126, 0.03, true).scale.y = 0.6;
    wisp(g, 0.21);
    return;
  }
  // A cream plate with a sand rim (light top), the food on it.
  cy(g, 0.15, 0.13, 0.025, 'sand', 0, 12);
  cy(g, 0.2, 0.15, 0.02, 'cream', 0.025, 14);
  ring(g, 0.19, 0.016, mat('white'), 0.046);
  const y = 0.045;
  switch (shape) {
    case 'pie': {
      // A deep round pie: crust wall, the filling on top, a fat crust rim and a cut slice gap read by two crust bars.
      cy(g, 0.13, 0.13, 0.06, 'tan', y, 12);
      cy(g, 0.115, 0.115, 0.01, food, y + 0.055, 12, 0, 0, true);
      ring(g, 0.122, 0.022, mat('sand'), y + 0.065);
      for (const a of [0.4, 1.9]) {
        const b = put(g, new THREE.BoxGeometry(0.2, 0.016, 0.03), 'sand', 0, y + 0.07, 0, true);
        b.rotation.y = a;
      }
      wisp(g, y + 0.14);
      break;
    }
    case 'skewer': {
      // Two skewers side by side, three fat chunks each (the dish colour and its accent).
      for (const z of [-0.05, 0.05]) {
        const stick = put(g, new THREE.CylinderGeometry(0.01, 0.01, 0.34, 5), 'tan', 0, y + 0.04, z, true);
        stick.rotation.z = Math.PI / 2;
        [-0.09, 0, 0.09].forEach((x, i) => {
          put(g, new THREE.BoxGeometry(0.065, 0.06, 0.06), i === 1 ? acc : food, x, y + 0.04, z, true);
        });
      }
      break;
    }
    case 'fish': {
      // A whole grilled fish with a tail fin and a lemon-ish garnish dot.
      const body = sp(g, 0.1, food, -0.01, y + 0.04, 0, true, 10, 6);
      body.scale.set(1.45, 0.5, 0.75);
      const tail = put(g, new THREE.ConeGeometry(0.06, 0.09, 4), food, 0.16, y + 0.04, 0, true);
      tail.rotation.z = Math.PI / 2;
      tail.scale.z = 0.45;
      sp(g, 0.035, 'butter', -0.08, y + 0.03, 0.09, true).scale.y = 0.6;
      sp(g, 0.012, 'night', -0.1, y + 0.06, 0.045, true, 5, 4);
      break;
    }
    case 'roast': {
      // Three roast lumps and a green sprig, a steam wisp.
      sp(g, 0.06, food, -0.055, y + 0.035, 0.01, true).scale.y = 0.8;
      sp(g, 0.055, food, 0.06, y + 0.032, -0.02, true).scale.y = 0.8;
      sp(g, 0.05, acc, 0.0, y + 0.03, 0.07, true).scale.y = 0.8;
      sp(g, 0.03, 'green', 0.02, y + 0.075, -0.04, true, 6, 4);
      wisp(g, y + 0.13);
      break;
    }
    default: {
      // A heaped helping with an accent topping.
      sp(g, 0.11, food, 0, y + 0.01, 0, true, 10, 6).scale.y = 0.6;
      sp(g, 0.04, acc, 0.02, y + 0.07, 0.02, true).scale.y = 0.7;
      wisp(g, y + 0.15);
    }
  }
}

/** The model of a carried / served drink or dish (stands on y = 0, faces +z, handle to +x). Not pickable by itself (callers decide). */
export function carryModel(item: MaterialId): THREE.Group {
  const g = new THREE.Group();
  g.name = `carry:${item}`;
  if (isDrinkId(item)) drink(g, item);
  else dish(g, item);
  return g;
}

// ---- TAVPERF 10 DEC: baked copies (the phone budget, 120 draw calls / 90k triangles) ----
// A carry model is 8 to 14 small meshes; a busy tavern showed 3 mugs on tables = 66 draw calls (main pass + shadow pass). A BAKED copy
// draws the same picture with a few calls: the plain lit colours move into the vertices and share ONE vertex-colour material per finish
// (room/mergeStatic.ts paletteFinish: roughness, metalness, side; the colour is the same linear value three uses), anything else
// (the see-through glass, the steam, a glowing drink) merges per material, and the whole model casts its shadow through ONE proxy on the
// shadow-only layer, its corners snapped to the shadow-map texel grid (clusterShape: the outline moves less than one texel).
// A baked model is FIXED: hidden parts (an empty leftover's contents) are left out, so setCarryEmpty does not apply to it.

const bakeMats = new Map<string, THREE.MeshStandardMaterial>();
function bakeMaterial(finish: string, like: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = bakeMats.get(finish);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: like.roughness, metalness: like.metalness, side: like.side, flatShading: like.flatShading, fog: like.fog });
    bakeMats.set(finish, m);
  }
  return m;
}
const proxyMats = new Map<THREE.Side, THREE.Material>();
function proxyMaterial(side: THREE.Side): THREE.Material {
  let m = proxyMats.get(side);
  if (!m) proxyMats.set(side, (m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side })));
  return m;
}

/** The attributes a material reads besides position and normal (a map reads uv, vertexColors reads color). */
function extraOf(m: THREE.Material): string[] {
  const s = m as THREE.MeshStandardMaterial;
  return [...(s.map ? ['uv'] : []), ...(s.vertexColors ? ['color'] : [])];
}

/** A placed, non-indexed copy with position + normal (+ `keep`) (+ a flat colour when `paint` is given). */
function bakedPart(src: THREE.BufferGeometry, matrix: THREE.Matrix4, paint: THREE.Color | null, normals = true, keep: readonly string[] = []): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && !(normals && name === 'normal') && !keep.includes(name)) geo.deleteAttribute(name);
  if (normals && !geo.attributes.normal) geo.computeVertexNormals();
  if (paint) {
    const n = (geo.attributes.position as THREE.BufferAttribute).count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = paint.r;
      a[i * 3 + 1] = paint.g;
      a[i * 3 + 2] = paint.b;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  }
  geo.applyMatrix4(matrix);
  return geo;
}

/** Bakes `src` (its visible meshes, in its own space) into a new group with the same name: see the block comment above. */
export function bakeCarry(src: THREE.Object3D): THREE.Group {
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert();
  const out = new THREE.Group();
  out.name = src.name;
  const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const shadows = new Map<THREE.Side, THREE.BufferGeometry[]>();
  const m4 = new THREE.Matrix4();
  src.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.Material;
    if (!mat.visible) return;
    m4.multiplyMatrices(inv, mesh.matrixWorld);
    const finish = paletteFinish(mat);
    const drawn = finish ? bakeMaterial(finish, mat as THREE.MeshStandardMaterial) : mat;
    let g = groups.get(drawn.uuid);
    if (!g) groups.set(drawn.uuid, (g = { mat: drawn, geos: [] }));
    g.geos.push(bakedPart(mesh.geometry, m4, finish ? (mat as THREE.MeshStandardMaterial).color : null, true, finish ? [] : extraOf(mat)));
    if (mesh.castShadow) {
      let list = shadows.get(mat.side);
      if (!list) shadows.set(mat.side, (list = []));
      list.push(bakedPart(mesh.geometry, m4, null, false));
    }
  });
  for (const g of groups.values()) {
    const merged = mergeGeometries(g.geos, false);
    // Parts that cannot merge (different attributes) stay apart: the same picture, a call each.
    for (const geo of merged ? [merged] : g.geos) out.add(new THREE.Mesh(geo, g.mat));
    if (merged) for (const x of g.geos) x.dispose();
  }
  for (const [side, geos] of shadows) {
    const merged = mergeGeometries(geos, false);
    for (const x of geos) x.dispose();
    if (!merged) continue;
    const proxy = new THREE.Mesh(clusterShape(merged), proxyMaterial(side));
    merged.dispose();
    proxy.castShadow = true;
    proxy.userData.shadowProxy = true;
    proxy.layers.set(SHADOW_ONLY_LAYER);
    out.add(proxy);
  }
  return out;
}

const baked = new Map<string, THREE.Group>();
/**
 * TAVPERF: a BAKED copy of carryModel(item) (empty = the leftover look), for the tables and the tray. Built once per look; every call
 * returns a clone that shares its geometry and materials. Not pickable by itself (callers decide).
 */
export function bakedCarryModel(item: MaterialId, empty = false): THREE.Group {
  const key = `${item}:${empty ? 'e' : 'f'}`;
  let t = baked.get(key);
  if (!t) {
    const src = carryModel(item);
    if (empty) setCarryEmpty(src, true);
    t = bakeCarry(src);
    baked.set(key, t);
  }
  return t.clone(true);
}

/**
 * TAVPERF: merges BAKED models (bakedCarryModel clones; world matrices current) into `into` (in into's space): one mesh per material and
 * one shadow proxy per side, so a whole table layer of mugs and plates costs a handful of draw calls whatever the count. Only visible
 * models and parts count. Returns the meshes made (the caller disposes their geometry on the next rebuild).
 */
export function mergeBaked(models: readonly THREE.Object3D[], into: THREE.Object3D): THREE.Mesh[] {
  into.updateMatrixWorld(true);
  const inv = into.matrixWorld.clone().invert();
  const groups = new Map<string, { mat: THREE.Material; proxy: boolean; geos: THREE.BufferGeometry[] }>();
  const m4 = new THREE.Matrix4();
  for (const root of models) {
    if (!root.visible) continue;
    root.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const proxy = mesh.userData.shadowProxy === true;
      const mat = mesh.material as THREE.Material;
      const housed = !proxy && fitsHouse(mat);
      const drawn = housed ? houseMaterial() : mat;
      const key = `${drawn.uuid}:${proxy}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { mat: drawn, proxy, geos: [] }));
      m4.multiplyMatrices(inv, mesh.matrixWorld);
      const geo = (mesh.geometry as THREE.BufferGeometry).clone().applyMatrix4(m4);
      g.geos.push(housed ? houseVertices(geo, mat, mesh.receiveShadow) : geo);
    });
  }
  const out: THREE.Mesh[] = [];
  for (const g of groups.values()) {
    const merged = mergeGeometries(g.geos, false);
    for (const x of merged ? g.geos : []) x.dispose();
    for (const geo of merged ? [merged] : g.geos) {
      const mesh = new THREE.Mesh(geo, g.mat);
      if (g.proxy) {
        mesh.castShadow = true;
        mesh.userData.shadowProxy = true;
        mesh.layers.set(SHADOW_ONLY_LAYER);
      }
      mesh.raycast = () => {};
      into.add(mesh);
      out.push(mesh);
    }
  }
  return out;
}

/** Draw calls of a model: the main pass (meshes the camera sees) and the shadow pass (meshes that cast). Tests and the budget. */
export function drawCalls(o: THREE.Object3D): { main: number; shadow: number } {
  let main = 0;
  let shadow = 0;
  o.traverseVisible((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.layers.isEnabled(SHADOW_ONLY_LAYER) && (mesh.material as THREE.Material).visible) main++;
    if (mesh.castShadow) shadow++;
  });
  return { main, shadow };
}

/** An empty leftover (a drunk mug, an eaten plate): hides the drink, the food and the steam, keeps the vessel. */
export function setCarryEmpty(g: THREE.Object3D, empty: boolean): void {
  g.traverse((o) => {
    if (o.userData.contents) o.visible = !empty;
    else if (o.userData.glass) (o as THREE.Mesh).material = empty ? o.userData.glass.empty : o.userData.glass.full;
  });
}

/** The waiter's wooden tray (24 Dec, owner's sheet): an oak deck with cut corners in a raised rim, two brass handles. 0.8 x 0.56, deck at TRAY_DECK_Y. */
export function waiterTray(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'waiter-tray';
  const slab = (w: number, d: number, cut: number, h: number, c: C, y: number, hole?: [number, number, number]): void => {
    const ring = (p: THREE.Path, a: number, b: number, k: number): void => { p.setFromPoints([[a, b - k], [a - k, b], [k - a, b], [-a, b - k], [-a, k - b], [k - a, -b], [a - k, -b], [a, k - b]].map(([x, z]) => new THREE.Vector2(x, z))); };
    const s = new THREE.Shape();
    ring(s, w / 2, d / 2, cut);
    if (hole) { const p = new THREE.Path(); ring(p, ...hole); s.holes.push(p); }
    put(g, new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), c, 0, y, 0);
  };
  slab(0.7, 0.5, 0.07, 0.05, 'tan', 0);
  for (const z of [-0.12, 0.12]) put(g, new THREE.BoxGeometry(0.66, 0.004, 0.012), 'walnut', 0, 0.05, z);
  slab(0.76, 0.56, 0.09, 0.085, 'oak', 0.004, [0.352, 0.252, 0.078]);
  for (const sx of [-1, 1]) {
    const grip = put(g, new THREE.TorusGeometry(0.07, 0.018, 5, 6, Math.PI), 'gold', sx * 0.375, 0.05, 0);
    grip.rotation.set(Math.PI / 2, 0, -sx * Math.PI / 2);
  }
  // TAVPERF: baked (5 meshes x main + shadow pass = 10 draw calls -> 2): the same look.
  return bakeCarry(g);
}

/**
 * Fills a tray group (child 0 = the tray) with up to BIG_TRAY_MAX items laid out by trayLayout. TAVPERF: the items stay as children (placed, for
 * whoever reads them) but are not drawn themselves: ONE merged load (mergeBaked, child 'tray-load' of the tray) draws them all.
 */
export function fillTray(tray: THREE.Group, items: readonly MaterialId[]): void {
  for (const child of [...tray.children].slice(1)) tray.remove(child);
  const base = tray.children[0];
  const old = base?.getObjectByName('tray-load');
  if (old) {
    old.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    old.removeFromParent();
  }
  for (const c of base?.children ?? []) c.visible = true; // the bare tray draws itself
  const shown = items.slice(0, BIG_TRAY_MAX);
  const spots = trayLayout(shown.length);
  const models = shown.map((item, i) => {
    const m = bakedCarryModel(item); // TAVPERF: the baked copy (same look, a few draw calls)
    m.scale.setScalar(trayScale(item, shown.length));
    const at = spots[i]!;
    m.position.set(at.x, TRAY_DECK_Y, at.z);
    if (shown.length > 3) {
      // The big tray: the footprint's centre (not the handle-shifted origin) goes on the spot.
      const f = carryFootprint(item);
      m.position.x -= f.cx * m.scale.x;
      m.position.z -= f.cz * m.scale.x;
    }
    tray.add(m);
    return m;
  });
  if (!base || !models.length) return;
  // Merge in the tray's space (detached copies; the tray model stands at the group's origin), then hide the separate copies.
  const load = new THREE.Group();
  load.name = 'tray-load';
  const space = new THREE.Group();
  // DRAW1 22 Dec: the tray itself goes into the load (its own meshes rest while something lies on it).
  for (const c of base.children) space.add(c.clone());
  space.add(...models.map((m) => m.clone()));
  space.updateMatrixWorld(true);
  mergeBaked(space.children, load);
  for (const c of base.children) c.visible = false;
  base.add(load);
  for (const m of models) m.visible = false;
}

/** Triangles of a model (tests, CH8 budget). */
export function triangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    n += (geo.index ? geo.index.count : geo.attributes.position!.count) / 3;
  });
  return n;
}
