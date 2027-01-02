// C5 SHOWCASE PIECES in 3D (docs/PLAN-WAVE-C.md C5): draws what a Curio Shelf or a Catch Wall shows, on top of its own model.
// The room's furniture is one merged batch (roomView.ts), so the things live in their own small group per piece that follows the
// piece's model (its world matrix and its visibility: a cut-away wall hides its plaque too). No rules here: the shelf ids come with the
// items (FurnitureItem.shown), the plaque's live record comes from GameAPI.getShowcase (shared/src/showcase.ts).
// - shelf: each thing = its bag icon (the baked charm picture) standing upright on a small walnut foot, in its cubby; a fish is the fish itself
//   (30 Dec, owner: no flat fish), on two pegs;
// - plaque: the fish = the SAME model as the held-up catch (mountedFish.ts), as long as the record says, and the record ("45 cm, 1.5 kg") on the brass plate.
// - jar (29 Dec): the insect itself, the mine's own model (mine/bugModels.ts);
// - plinth (RB4): the jewel = a small cube in the block's OWN look (blocks3d lookMaterials, the gem cut), floating and turning slowly.
import * as THREE from 'three';
import { boardFont } from '../tavern/boardFont.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FISH_TYPES, getFurnitureType, isBugId, isMaterialId, showKindOf, type FurnitureItem, type GameAPI, type PlaqueView } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { blockLook } from '../blocks/blockLooks.ts';
import { lookMaterials } from '../blocks/blocks3d.ts';
import { reducedMotion } from '../kit.ts';
import { PLAQUE_TEXT_SPOT, SHOWCASE_SPOTS, TROPHY_BIG_K } from '../models/showcase.ts';
import { fishLate, fishSoon, onFishIn } from '../fx/fishModels3d.ts';
import { buildFish3d } from '../game/catchShow3d.ts';
import { CATCH_KEEPSAKES } from '../fx/catchKeepsakes.ts';
import { mountedFish } from './mountedFish.ts';
import { bugModel, type BugModel } from '../mine/bugModels.ts';
import type { RoomView3d } from './roomView.ts';

/** Shelves and plaques showing stand-ins ask for their fish again this often (ms). */
const FISH_AGAIN_MS = 15_000;
/** Size of a thing's picture on a shelf (units; a cubby is about 0.5 wide). */
const THING = 0.34;
/** RB4: the plinth jewel's cube size (units) and its slow turn (radians a second) and bob (units). */
const JEWEL = 0.3;
const JEWEL_TURN = 0.6;
const JEWEL_BOB = 0.025;
const JEWEL_LIFT_S = 0.85;
const JEWEL_BOX = new THREE.BoxGeometry(JEWEL, JEWEL, JEWEL);

const loader = new THREE.TextureLoader();
const textures = new Map<string, THREE.Texture>();
const iconMats = new Map<string, THREE.MeshBasicMaterial>();
const PLANE = new THREE.PlaneGeometry(THING, THING);
const FOOT = new THREE.CylinderGeometry(0.07, 0.09, 0.04, 10);
const FOOT_MAT = new THREE.MeshStandardMaterial({ color: '#5d3a28', roughness: 0.8 });

function iconMat(id: string): THREE.MeshBasicMaterial | null {
  if (!isMaterialId(id)) return null;
  let m = iconMats.get(id);
  if (!m) {
    let t = textures.get(id);
    if (!t) {
      t = loader.load(materialIconUrl(id));
      t.colorSpace = THREE.SRGBColorSpace;
      textures.set(id, t);
    }
    m = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    iconMats.set(id, m);
  }
  return m;
}

/** The record text on the brass plate (a small canvas; dark walnut letters). */
function plateText(line: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 56;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a2a1c';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 36;
  const family = boardFont();
  g.font = `${size}px ${family}`;
  while (size > 14 && g.measureText(line).width > 240) g.font = `${(size -= 2)}px ${family}`;
  g.fillText(line, 128, 30, 240);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLAQUE_TEXT_SPOT.w, PLAQUE_TEXT_SPOT.h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  mesh.position.set(PLAQUE_TEXT_SPOT.x, PLAQUE_TEXT_SPOT.y, PLAQUE_TEXT_SPOT.z);
  mesh.userData.own = true;
  return mesh;
}

const isFish = (id: string | null | undefined): id is string => FISH_TYPES.some((f) => f.id === id);
/** A fish in a cubby, a flank to the room, nose a little to the viewer. A deep fish (angelfish, puffer) is held to the cubby's height. */
const SHELF_FISH = { long: 0.42, tall: 0.36, up: 0.05, peg: 0.09 } as const;
const PEG = new THREE.CylinderGeometry(0.012, 0.016, 1, 6).translate(0, 0.5, 0);
function shelfFish(id: string): THREE.Group {
  const g = new THREE.Group();
  const fish = buildFish3d(id, FISH_TYPES.find((f) => f.id === id)!.icon.colors);
  for (const o of fish.children) o.rotation.z = 0;
  const box = new THREE.Box3().setFromObject(fish, true);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  const k = Math.min(SHELF_FISH.long / size.x, SHELF_FISH.tall / size.y);
  fish.scale.setScalar(k);
  fish.position.set(-mid.x * k, SHELF_FISH.up - box.min.y * k, -mid.z * k);
  g.add(fish);
  const pegs = new THREE.Mesh(mergeGeometries([-1, 1].map((s) => PEG.clone().scale(1, SHELF_FISH.up + (size.y * k) / 2, 1).translate(s * SHELF_FISH.peg, 0, 0)))!, FOOT_MAT);
  pegs.userData.ownShape = true;
  g.add(pegs);
  g.rotation.y = 0.18;
  return g;
}

function shelfThings(item: FurnitureItem): THREE.Group {
  const g = new THREE.Group();
  const spots = SHOWCASE_SPOTS[item.typeId] ?? [];
  (item.shown?.ids ?? []).forEach((id, i) => {
    const at = spots[i];
    if (at && isFish(id)) {
      const f = shelfFish(id);
      f.position.set(at.x, at.y, at.z);
      g.add(f);
      return;
    }
    if (at && id && Object.hasOwn(CATCH_KEEPSAKES, id)) {
      const find = buildFish3d(id, []);
      const box = new THREE.Box3().setFromObject(find, true);
      const size = box.getSize(new THREE.Vector3());
      const k = THING / Math.max(size.x, size.y, size.z);
      find.scale.setScalar(k);
      find.position.set(at.x, at.y + 0.04 - box.min.y * k, at.z);
      const foot = new THREE.Mesh(FOOT, FOOT_MAT);
      foot.position.set(at.x, at.y + 0.02, at.z);
      g.add(foot, find);
      return;
    }
    const m = id && at ? iconMat(id) : null;
    if (!m || !at) return;
    const foot = new THREE.Mesh(FOOT, FOOT_MAT);
    foot.position.set(at.x, at.y + 0.02, at.z);
    const pic = new THREE.Mesh(PLANE, m);
    pic.position.set(at.x, at.y + 0.04 + THING / 2, at.z + 0.01);
    g.add(foot, pic);
  });
  return g;
}

/** `k` = the board's size (a wall trophy of a long kind hangs on a bigger one). */
function plaqueThings(v: PlaqueView | null, k = 1): THREE.Group {
  const g = new THREE.Group();
  const on = new THREE.Group();
  on.scale.setScalar(k);
  if (v) on.add(mountedFish(v.id, v.cm), plateText(v.line));
  g.add(on);
  return g;
}

/** RB4: the jewel on a plinth, in its own block look; `userData.spin` marks the cube update() turns. */
function plinthThings(item: FurnitureItem): THREE.Group {
  const g = new THREE.Group();
  const at = SHOWCASE_SPOTS[item.typeId]?.[0];
  const id = item.shown?.ids[0];
  if (!at || !id || !isMaterialId(id)) return g;
  let mats: THREE.Material[];
  try {
    mats = lookMaterials(blockLook(id));
  } catch {
    return g;
  }
  const cube = new THREE.Mesh(JEWEL_BOX, mats);
  cube.position.set(at.x, at.y + JEWEL / 2, at.z);
  cube.rotation.set(0.35, 0.6, 0.25);
  cube.castShadow = true;
  cube.userData.spin = at.y + JEWEL / 2;
  g.add(cube);
  return g;
}

/** The insect in a Bug Jar: the same model as in the mine, small enough to turn round; it breathes and folds its wings (update()). */
const JAR_BUG = 0.62;
function jarThings(item: FurnitureItem): THREE.Group {
  const g = new THREE.Group();
  const at = SHOWCASE_SPOTS[item.typeId]?.[0];
  const id = item.shown?.ids[0];
  if (!at || !id || !isBugId(id)) return g;
  const m = bugModel(id, item.uid);
  m.root.position.set(at.x, at.y, at.z);
  m.root.scale.setScalar(JAR_BUG);
  m.root.rotation.y = 0.5;
  m.pose({ t: 0, dist: 0, air: 0 });
  g.add(m.root);
  g.userData.bug = m;
  return g;
}

/** Frees what a group made for itself (the plate text); shared geometry, fish parts and icon materials stay cached. */
function dropOwn(g: THREE.Object3D): void {
  (g.userData.bug as BugModel | undefined)?.free();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (o.userData.ownShape) m.geometry.dispose();
    if (!o.userData.own) return;
    m.geometry.dispose();
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}

export interface Showcase3d {
  /** The room's items changed (or a showcase was filled): rebuild what changed. */
  sync(): void;
  /** Every frame: the things follow their piece's model (and a new item list re-syncs by itself). */
  update(): void;
}

export function setupShowcase3d(h: { scene: THREE.Scene; view: RoomView3d; api: GameAPI; picking: () => boolean }): Showcase3d {
  const root = new THREE.Group();
  root.name = 'showcase-things';
  h.scene.add(root);
  const pieces = new Map<number, { key: string; g: THREE.Group }>();
  // Only a changed display gets a lift. Loading a furnished room leaves its jewels at rest.
  let lift: { uid: number; start?: number } | null = null;
  let gen = 0;
  /** The fish on show that are still a stand-in, by piece; and when to ask again. */
  const standIns = new Map<number, readonly string[]>();
  let askAt = Infinity;
  const track = (uid: number, ids: readonly string[]): void => {
    if (!standIns.size) askAt = performance.now() + FISH_AGAIN_MS;
    standIns.set(uid, ids);
  };

  // On phones the picker covers the plinth. Start when it slides away, then finish even if reopened.
  const reveal = (t: number, still: boolean): number => {
    if (!lift) return 0;
    if (lift.start === undefined && h.picking() && !still) return 0;
    lift.start ??= t;
    const phase = (t - lift.start) / JEWEL_LIFT_S;
    if (still || phase >= 1) {
      lift = null;
      return 0;
    }
    return Math.sin(Math.PI * phase) ** 2;
  };

  const drop = (uid: number): void => {
    const p = pieces.get(uid);
    if (!p) return;
    if (lift?.uid === uid) lift = null;
    root.remove(p.g);
    dropOwn(p.g);
    pieces.delete(uid);
    standIns.delete(uid);
  };

  const sync = (retry = false): void => {
    const run = ++gen;
    const keep = new Set<number>();
    for (const item of h.view.items) {
      const kind = showKindOf(item.typeId);
      if (!kind || kind === 'tank') continue; // the fish of an aquarium: outdoors/fishShowTank3d.ts
      keep.add(item.uid);
      const key = JSON.stringify(item.shown?.ids ?? []);
      if (kind === 'items' || kind === 'jewel' || kind === 'bug') {
        const coming = kind === 'items' ? (item.shown?.ids ?? []).filter((id): id is string => isFish(id) && fishLate(id)) : [];
        const k = `${key}|${coming.join()}`;
        if (pieces.get(item.uid)?.key === k) {
          // A cached shelf skips buildFish3d. Retry the download and let onFishIn replace it.
          if (retry) for (const id of coming) void fishSoon(id);
          continue;
        }
        drop(item.uid);
        if (coming.length > 0) track(item.uid, coming);
        const g = kind === 'jewel' ? plinthThings(item) : kind === 'bug' ? jarThings(item) : shelfThings(item);
        g.matrixAutoUpdate = false;
        root.add(g);
        pieces.set(item.uid, { key: k, g });
        if (kind === 'jewel' && g.children.length && h.picking() && !reducedMotion()) lift = { uid: item.uid };
      } else {
        // The plaque: its record is read live (a better catch changes it), so it asks every sync.
        void h.api.getShowcase(item.uid).then(async (v) => {
          const id = v?.plaque?.id;
          if (id) await fishSoon(id); // it comes in as itself, or as the stand-in when that takes long
          if (run !== gen) return;
          const late = id !== undefined && fishLate(id);
          // The species too: two records can read the same, and another room's piece can have this uid.
          const k = `${key}|${id ?? ''}|${v?.plaque?.line ?? ''}|${late}`;
          if (pieces.get(item.uid)?.key === k) return;
          drop(item.uid);
          const g = plaqueThings(v?.plaque ?? null, kind === 'trophy' && getFurnitureType(item.typeId).w > 48 ? TROPHY_BIG_K : 1);
          g.matrixAutoUpdate = false;
          root.add(g);
          pieces.set(item.uid, { key: k, g });
          if (late) track(item.uid, [id]);
        });
      }
    }
    for (const uid of [...pieces.keys()]) if (!keep.has(uid)) drop(uid);
  };

  onFishIn((id) => [...standIns.values()].some((s) => s.includes(id)) && sync());

  let seenItems: readonly FurnitureItem[] | null = null;
  const update = (): void => {
    // RoomView3d.setItems makes a new list on every change (a move, a room change, a thing put on a shelf): then the things follow.
    if (h.view.items !== seenItems) {
      seenItems = h.view.items;
      sync();
    }
    if (standIns.size > 0 && performance.now() >= askAt) {
      askAt = performance.now() + FISH_AGAIN_MS;
      sync(true);
    }
    const t = performance.now() / 1000;
    const still = reducedMotion();
    for (const [uid, p] of pieces) {
      const model = h.view.model(uid);
      // RB4: the plinth jewel turns slowly and bobs a little (parked when the player asks for less motion).
      if (!still || lift?.uid === uid) {
        for (const c of p.g.children) {
          if (typeof c.userData.spin !== 'number') continue;
          c.rotation.y = 0.6 + t * JEWEL_TURN;
          c.position.y = c.userData.spin + Math.sin(t * 1.3 + uid) * JEWEL_BOB;
          if (lift?.uid === uid) {
            const rise = reveal(t, still);
            c.position.y += rise * JEWEL * 0.55;
            c.rotation.y += rise * 0.5;
          }
          c.updateMatrix();
        }
      }
      if (!still && p.g.visible) (p.g.userData.bug as BugModel | undefined)?.pose({ t, dist: 0, air: 0 });
      p.g.visible = model?.visible === true;
      if (model && p.g.visible) {
        model.updateWorldMatrix(true, false);
        p.g.matrix.copy(model.matrixWorld);
        p.g.matrixWorldNeedsUpdate = true;
      }
    }
  };

  return { sync, update };
}
