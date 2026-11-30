// Blocky avatar pictures, step 1 of 2: build the real blocky geometry, pose its bones exactly like three/character.ts
// does (poseFor + faceFor + the sit / lie hip heights), skin it on the CPU and write one JSON scene per sheet.
// Run:  npx tsx art-src/blocky/export.ts <outDir> [sheet|gallery]
// Step 2: render.py (Blender headless) and sheet.mjs (labels). See sheet.mjs, which runs all three.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { CLOTHING, guestLook, PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { blockyFigureOf, blockySkinnedFigure, VARIANTS, type Proportions } from '../../client/src/three/people/blocky/figure.ts';
import { lookOf, ramp4, type HeldId, type Look } from '../../client/src/three/people/look3d.ts';
import { ROLES, roleLook } from '../../client/src/three/people/roles3d.ts';
import { faceFor, JOINTS, poseFor, type BodyState, type Gesture, type Mood } from '../../client/src/three/people/pose3d.ts';
import { BONE_INDEX, type BoneName } from '../../client/src/three/people/rig3d.ts';
import { heldModel } from '../../client/src/three/people/held3d.ts';

interface Shot {
  look: Look;
  P?: Proportions;
  /** Heading in degrees: 45 = facing the camera, 0 / 90 = the two front three-quarter views, 225 = back. */
  yaw?: number;
  state?: BodyState;
  gesture?: Gesture;
  mood?: Mood;
  carry?: boolean;
  held?: HeldId;
  walk?: number;
  phase?: number;
  /** Seconds into an action gesture. */
  gt?: number;
  t?: number;
  stool?: boolean;
}
export interface Tile {
  /** Position on the sheet in world units: x to the right, y down (the tile's floor point). */
  x: number;
  y: number;
  label: string;
  sub?: string;
  /** Flat arrays, three.js coordinates, relative to the floor point. */
  pos: number[];
  nor: number[];
  col: number[];
  kind: number[];
  tris: number;
  floor: boolean;
}

const raw = (n: PaletteName): THREE.Color => new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(n)]!);

function emit(out: Tile, geo: THREE.BufferGeometry, world: THREE.Matrix4, color: THREE.Color | null, kindOf: (i: number) => number, skin?: THREE.SkinnedMesh): void {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const c = g.getAttribute('color');
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(world);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // The skinned normal: skin a second point a little along the normal and take the difference.
    w.fromBufferAttribute(n, i).multiplyScalar(0.001).add(v);
    if (skin) {
      skin.applyBoneTransform(i, v);
      skin.applyBoneTransform(i, w);
    }
    w.sub(v).applyMatrix3(nm).normalize();
    v.applyMatrix4(world);
    out.pos.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4));
    out.nor.push(+w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3));
    if (color) out.col.push(color.r, color.g, color.b);
    else out.col.push(c!.getX(i), c!.getY(i), c!.getZ(i));
    out.kind.push(kindOf(i));
  }
}

function tile(x: number, y: number, label: string, s: Shot, sub?: string, floor = true): Tile {
  const out: Tile = { x, y, label, sub, pos: [], nor: [], col: [], kind: [], tris: 0, floor };
  const P = s.P ?? VARIANTS.B;
  const { geo, mats } = blockyFigureOf(s.look, P);
  out.tris = geo.getAttribute('position').count / 3;
  const { mesh, bones } = blockySkinnedFigure(geo, mats, P);
  const bone = (n: BoneName): THREE.Bone => bones[BONE_INDEX[n]]!;
  const t = s.t ?? 0.3;
  const state = s.state ?? 'idle';
  const gesture = s.gesture ?? null;
  const pose = poseFor({ state, gesture, carry: !!s.carry, phase: s.phase ?? Math.PI / 2, t, gt: s.gt ?? 0, seed: 1, walkMix: s.walk ?? 0 });
  for (const j of JOINTS) bone(j).rotation.set(pose.rot[j].x, pose.rot[j].y, pose.rot[j].z);
  const seatY = 0.46;
  let hipY = P.hipY + pose.hip.y;
  let hipZ = 0;
  if (state === 'sit') hipY = seatY + 0.07;
  if (state === 'lie') {
    hipY = 0.17;
    hipZ = 0.26;
  }
  bone('hips').position.y = hipY;
  bone('hips').position.z = hipZ;
  // The face, as character.ts faceUpdate sets it.
  const f = faceFor(s.mood ?? 'neutral', gesture, false, t);
  bone('eyes').scale.set(1, Math.max(0.001, f.eyes), 1);
  const joy = f.joy || (s.mood === 'happy' && f.eyes < 0.5);
  bone('eyesJoy').scale.setScalar(joy ? 1 : 0.0001);
  if (joy) bone('eyes').scale.set(1, 0.0001, 1);
  for (const [n, m] of [['mouth', 'flat'], ['mouthSmile', 'smile'], ['mouthO', 'o'], ['mouthSad', 'sad']] as const) bone(n).scale.setScalar(f.mouth === m ? 1 : 0.0001);
  const browY = bone('browL').position.y;
  bone('browL').rotation.z = -f.brow;
  bone('browR').rotation.z = f.brow;
  bone('browL').position.y = bone('browR').position.y = browY + f.browY;
  const held = s.held ? heldModel(s.held) : null;
  if (held) bone('handR').add(held);
  mesh.updateMatrixWorld(true);
  mesh.skeleton.update();
  const yaw = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(s.yaw ?? 45));
  const kinds = mats.map((m) => (m.type === 'MeshBasicMaterial' ? 2 : (m as THREE.MeshStandardMaterial).metalness > 0.1 ? 1 : 0));
  const kindOf = (i: number): number => kinds[geo.groups.find((g) => i >= g.start && i < g.start + g.count)?.materialIndex ?? 0]!;
  emit(out, geo, yaw, null, kindOf, mesh);
  held?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mt = m.material as THREE.MeshStandardMaterial;
    emit(out, m.geometry, new THREE.Matrix4().multiplyMatrices(yaw, m.matrixWorld), mt.color, () => (mt.emissiveIntensity > 0.5 && mt.emissive.r > 0 ? 2 : mt.metalness > 0.1 ? 1 : 0));
  });
  const prop = (w: number, h: number, d: number, c: PaletteName, x: number, y: number, z: number): void =>
    emit(out, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().multiplyMatrices(yaw, new THREE.Matrix4().makeTranslation(x, y, z)), raw(c), () => 0);
  if (s.carry) {
    // The tray exactly where ownAvatar.ts holds it, with two mugs.
    prop(0.62, 0.04, 0.42, 'walnut', 0, 0.86, 0.4);
    for (const x of [-0.15, 0.15]) {
      prop(0.13, 0.15, 0.13, 'oak', x, 0.955, 0.4);
      prop(0.11, 0.04, 0.11, 'cream', x, 1.045, 0.4);
    }
  }
  if (s.stool) {
    prop(0.5, 0.08, 0.5, 'oak', 0, seatY - 0.04, -0.04);
    for (const x of [-0.18, 0.18]) for (const z of [-0.2, 0.12]) prop(0.07, seatY - 0.08, 0.07, 'walnut', x, (seatY - 0.08) / 2, z);
  }
  return out;
}

// ---------- the looks shown ----------
const bare = (r: string): Look => ({ ...roleLook(r), held: undefined });
const dress = (o: Partial<Look> & { skinName?: PaletteName; hairName?: PaletteName; top_?: PaletteName; legs_?: PaletteName; shoes_?: PaletteName }): Look => ({
  skin: ramp4(o.skinName ?? 'skin'),
  hair: ramp4(o.hairName ?? 'walnut'),
  hairStyle: o.hairStyle ?? 'short',
  top: o.top ?? 'tunic',
  topColor: ramp4(o.top_ ?? 'forest'),
  bottoms: o.bottoms ?? 'trousers',
  legsColor: ramp4(o.legs_ ?? 'dusk'),
  shoes: ramp4(o.shoes_ ?? 'walnut'),
  hat: o.hat,
  outer: o.outer,
  apron: o.apron,
});

const hero = dress({ hairStyle: 'short', hairName: 'rust', top: 'tunic', top_: 'forest', legs_: 'walnut' });
const OUTFITS: [string, string, Look][] = [
  ['New player', 'tunic', hero],
  ['Waiter', 'braids, apron', bare('waiter')],
  ['Cook', 'cook cap', bare('cook')],
  ['Bard', 'feather cap', bare('bard')],
  ['Noble', 'ember robe, circlet', bare('noble')],
  ['Knight', 'helm, cloak', bare('knight')],
];

function sheet(): Tile[] {
  const out: Tile[] = [];
  const variantLook = dress({ hairStyle: 'short', hairName: 'rust', top: 'vest', top_: 'crimson', legs_: 'navy' });
  (['A', 'B', 'C'] as const).forEach((id, i) => {
    const P = VARIANTS[id];
    const x = i * 3.6;
    const g = blockyFigureOf(variantLook, P).geo;
    g.computeBoundingBox();
    const heads = (g.boundingBox!.max.y / (P.headH + 0.03)).toFixed(1);
    out.push(tile(x, 0, `${id}  ${P.name}${id === 'B' ? '  (recommended)' : ''}`, { look: variantLook, P, yaw: 45 }, `front, about ${heads} heads`));
    out.push(tile(x + 1.5, 0, '', { look: variantLook, P, yaw: 90 }, 'side-iso'));
  });
  OUTFITS.forEach(([name, sub, look], i) => out.push(tile(i * 1.74, 2.55, name, { look, yaw: i % 2 ? 62 : 28 }, sub)));
  const poses: [string, Shot][] = [
    ['Walk', { look: hero, yaw: 90, walk: 1, phase: 1.9 }],
    ['Carry the tray', { look: bare('waiter'), yaw: 20, carry: true, mood: 'happy' }],
    ['Sit', { look: bare('merchant'), yaw: 20, state: 'sit', stool: true, mood: 'happy' }],
    ['Chop', { look: bare('miner'), yaw: 90, gesture: 'chop', gt: 0.12, held: 'pickaxe' }],
    ['Swing', { look: bare('guard'), yaw: 35, gesture: 'swing', gt: 0.078, held: 'sword' }],
    ['Pour / drink', { look: bare('barkeep'), yaw: 20, gesture: 'drink', t: 0.15, held: 'mug' }],
  ];
  poses.forEach(([name, s], i) => out.push(tile(i * 1.74, 5.1, name, s)));
  const more: [string, Shot][] = [
    ['Wave', { look: bare('farmer'), yaw: 45, gesture: 'wave', t: 0.14 }],
    ['Cheer', { look: bare('fisher'), yaw: 45, gesture: 'cheer', t: 0.22 }],
    ['Sad', { look: bare('monk'), yaw: 45, mood: 'sad' }],
    ['Surprised', { look: dress({ hairStyle: 'bob', hairName: 'gold', top: 'long_sleeve', top_: 'navy', bottoms: 'skirt', legs_: 'crimson', skinName: 'tan' }), yaw: 45, mood: 'surprised' }],
    ['Death', { look: hero, yaw: 70, gesture: 'death' }],
    ['Back (cloak)', { look: dress({ hairStyle: 'long', hairName: 'night', top: 'jerkin', top_: 'walnut', outer: 'cloak', skinName: 'oak' }), yaw: 235 }],
  ];
  more.forEach(([name, s], i) => out.push(tile(i * 1.74, 7.65, name, s)));
  return out;
}

/** Every clothing id once (my own QA sheet): hair, hats, tops, bottoms, outer, then guests. */
function gallery(): Tile[] {
  const out: Tile[] = [];
  let row = 0;
  const per = 9;
  const add = (items: [string, Look][], yaw: number): void => {
    items.forEach(([name, look], i) => out.push(tile((i % per) * 1.6, (row + Math.floor(i / per)) * 2.4, name, { look, yaw })));
    row += Math.ceil(items.length / per);
  };
  const ids = (slot: string): string[] => CLOTHING.filter((c) => c.slot === slot).map((c) => c.id);
  const base = dress({ top: 'long_sleeve', top_: 'cream', legs_: 'navy' });
  add(ids('hair').map((id) => [id, { ...base, hairStyle: id, hair: ramp4('rust') }]), 28);
  add(ids('hat').map((id) => [id, { ...base, hat: id }]), 28);
  add([...ids('top'), 'monk_robe'].map((id) => [id, { ...base, top: id, topColor: ramp4(id === 'ember_robe' ? 'crimson' : 'forest') }]), 45);
  add(ids('bottoms').map((id) => [id, { ...base, top: 't_shirt', bottoms: id, legsColor: ramp4(id === 'moonweave' ? 'plum' : 'navy') }]), 45);
  add([...ids('outer').map((id): [string, Look] => [id, { ...base, outer: id }]), ...Object.keys(ROLES).slice(0, 6).map((r): [string, Look] => [r, bare(r)])], 28);
  add(Array.from({ length: 9 }, (_, i): [string, Look] => [`guest ${i}`, lookOf(guestLook(i * 3 + 1))]), 62);
  return out;
}

const dir = process.argv[2]!;
const which = process.argv[3] ?? 'sheet';
const tiles = which === 'gallery' ? gallery() : sheet();
writeFileSync(join(dir, `${which}.json`), JSON.stringify({ tiles }));
console.log(which, tiles.length, 'figures, max tris', Math.max(...tiles.map((t) => t.tris)));
