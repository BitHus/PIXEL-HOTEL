// 3D room view: the building (world.ts), the Inn doors and one code-made model per placed item, from the room and items the GameAPI returned.
// Any room kind uses it (tavern, hotel, cellar; farm and lake later): setRoom swaps the whole room in place. Picking: which item, floor
// point, surface top or back-wall point is under a ray. Wall items hide with their wall when it is cut away. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, cellarFixtures, footprintRect, getFurnitureType, rectsOverlap, hasOnOff, inStaffZone, isPublicRoomId, kitchenZone, staffZones, topRect, wallHookBlocked, wallRuns, WALL_SIDES, type AvatarLook, type FurnitureItem, type Point, type Rect, type Room, type WallRun, type WallSide } from '@pixel-hotel/shared';
import { fadedFlameMaterial, flameMaterial } from '../fx/flame3d.ts';
import { dropFlames, flames, inside, U } from '../kit.ts';
import { cloneFinished } from '../models/finish.ts';
import { BARE_TOP } from '../models/shopCraft.ts';
import { furnitureModel, mountedLate, SURFACE_Y } from '../models.ts';
import { playgroundLate } from '../models/playgroundFurniture.ts';
import { showpieceLate } from '../models/showpieces.ts';
import { outfitDummy3d } from '../people/outfitDummy3d.ts';
import { YAW } from '../core/facing.ts';
import { buildWorld, ownGround, shellPlan, shellPlanKey, type World } from '../world.ts';
import { buildDoors, pickDoorId } from './doors3d.ts';
import { contactShades, shadeSpotOf, type ShadeSpot, type ShadeWall } from './contactShade.ts';
import { RoomBatch } from './roomBatch.ts';
import { type MergeOptions, mergeInto, ROOM_CHUNK, staticMeshes } from './mergeStatic.ts';
import { disposeGlowParts, markGlowParts } from './glowParts.ts';
import { FADE_REBUILD_MS, fadeKept, fadeScanDue, fadeWantedParts, prepTableHidesBody, occluderBoxes, type Box3u } from '../core/occlusion.ts';
import { staffFacingYaw } from './staffFacing.ts';
import { barFront } from './barFront.ts';
import { barSteps, barStepMeshes, BAR_STEP_Y, type BarStep } from './barStep.ts';
import type { YieldBox } from './shell/shellKit.ts';
import { tavernLeanOn } from './shell/shellFlags.ts';
import { cellarWorkModel } from '../models/cellarWork.ts';
import { lightPoolPlan } from './shell/lightPoolPlan.ts';
import { backWallsShow, freeYaw, itemPose3d, WALL_FACE, WALL_YAW, wallShows, wallSideOf } from './itemPose.ts';
import { isRugType, rugLifts } from './rugStack.ts';
import { liftWallDecor } from './wallLift.ts';
import { wearsTrial, wornRoom, type StyleTrial } from '../build/styleTrial.ts';
import { vaseSlideStarts, isTableProp, vaseOffsets } from '../tavern/vaseMotion.ts';

/** Surface height when the models do not name one (world units). */
export const SURFACE_FALLBACK = 0.8;

/** The height of a piece's top (units): the models' own number, else the data's `top.h` (FP1: shelves, cases, the mantel), else the fallback. */
export const surfaceY = (typeId: string): number => SURFACE_Y[typeId] ?? (getFurnitureType(typeId).top ? getFurnitureType(typeId).top!.h / U : SURFACE_FALLBACK);

/** RUG STACK 19 DEC: how high a rug's model rises above the floor (units), measured once per type. */
const rugThickOf = new Map<string, number>();
function rugThick(typeId: string): number {
  let t = rugThickOf.get(typeId);
  if (t === undefined) {
    const type = getFurnitureType(typeId);
    t = isRugType(typeId) ? Math.max(0, new THREE.Box3().setFromObject(furnitureModel(typeId, type.w, type.d)).max.y) : 0;
    rugThickOf.set(typeId, t);
  }
  return t;
}

/** A hit on a wall face (FP1: any side): the run, the place along it (world px), and the height on the wall (units). */
export interface WallHit {
  side: WallSide;
  run: WallRun;
  along: number;
  h: number;
}

/** Frees the geometry a world built (materials are shared through kit.ts and stay), plus the few materials that own a texture (userData.ownTexture: the farm's grass canvas, CP3). */
function disposeGeometry(o: THREE.Object3D): void {
  o.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    if (c instanceof THREE.BatchedMesh) c.dispose(); // its own tables too (yard/yard3d.ts)
    else c.geometry.dispose();
    const m = c.material as THREE.Material | THREE.Material[];
    for (const x of Array.isArray(m) ? m : [m]) {
      if (!x.userData.ownTexture) continue;
      (x as THREE.MeshStandardMaterial).map?.dispose();
      x.dispose();
    }
  });
}

/** Opacity of a piece that stands in front of the avatar. */
export const FADE_OPACITY = 0.28;

const faded = new WeakMap<THREE.Material, THREE.Material>();
/** One see-through copy per solid material, made once and shared (no per-frame allocation). */
function fadedMaterial(m: THREE.Material): THREE.Material {
  let f = faded.get(m);
  if (!f) {
    f = cloneFinished(m);
    f.transparent = true;
    f.opacity = FADE_OPACITY;
    f.depthWrite = false;
    faded.set(m, f);
  }
  return f;
}

/** The world boxes of the model's meshes that can hide the avatar (TABLE FADE FIX 4 Dec: per part, so a candle does not make a whole table tall). */
function occluderPartsOf(model: THREE.Object3D): Box3u[] {
  model.updateMatrixWorld(true);
  const parts: Box3u[] = [];
  const b = new THREE.Box3();
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = o.geometry as THREE.BufferGeometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    b.copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
    if (!b.isEmpty()) parts.push({ minX: b.min.x, maxX: b.max.x, minY: b.min.y, maxY: b.max.y, minZ: b.min.z, maxZ: b.max.z });
  });
  return occluderBoxes(parts);
}

/**
 * FIRST LOAD 3 (27 Dec): the shell of an indoor room is laid out round its things (shellYield), so it is built once, when those stand: until
 * then an empty one whose key fits no plan. Before, the tavern was built twice at every start and every way in.
 */
const firstWorld = (room: Room): World => (ownGround(room) ? buildWorld(room) : { group: new THREE.Group(), floor: [], cutaway() {}, animate() {}, windowGlass: new THREE.MeshStandardMaterial(), shellKey: '' });

export class RoomView3d {
  readonly group = new THREE.Group();
  world: World;
  doors: THREE.Group;
  /** `tall` = a fade candidate (a floor piece with a part that can hide the avatar); `parts` = those parts' boxes, measured once when the model is built. */
  private readonly models = new Map<number, { model: THREE.Group; key: string; wall: boolean; placedY: number; side: WallSide; typeId: string; tall: boolean; parts: Box3u[] }>();
  /** NOTHING HIDES YOU: items between the camera and the avatar, drawn see-through (own meshes, shared faded material copies) instead of in the batch. */
  private fading = new Set<number>();
  private fadeAt = -Infinity;
  /** REVIEW 2 DEC M3: where the last fade check looked from (it runs again only after a move or a turn), and a change still waiting for its slot. */
  private readonly fadeLast = { x: Number.NaN, z: Number.NaN, gx: Number.NaN, gz: Number.NaN };
  private fadePending = false;
  private wholeInFront = false;
  /** The staff zones behind the bar and the kitchen annex (world px): the working bar pieces never fade while the avatar stands there. */
  private behindBarZones: Rect[] = [];
  private steps: BarStep[] = [];
  // Vases slide. Cheese boards free the place until the plate is cleared. Its original position is also the exact Build and picking anchor.
  private readonly vases = new Map<number, { model: THREE.Group; home: THREE.Vector3; tucked: boolean }>();
  private shifts: ReturnType<typeof vaseOffsets> = new Map();
  private settingKey?: string;
  private repainted = false;
  /** Reproject a current meal after building or repainting, even without a new guest event. */
  onTableLayout?: () => void;
  private checkSlides = false;
  private dishes: Parameters<typeof vaseSlideStarts>[3] = [];

  setTableware(settings: Parameters<typeof vaseOffsets>[1]): void {
    if (!this.vases.size) return;
    // Patience ticks do not move dishes. Repeat the search only for changed places or furniture.
    const dishes = Array.from(settings);
    const key = dishes.map(d => `${d.item}:${d.x},${d.z}`).join('|');
    if (key === this.settingKey) return;
    this.settingKey = key;
    this.shifts = vaseOffsets(this.items, dishes);
    this.dishes = dishes;
    this.checkSlides = true;
  }

  updateVases(dt: number, building: boolean, still: boolean): void {
    if (!this.vases.size) return;
    const step = building || still || this.repainted ? 1 : 1 - Math.exp(-dt * 17);
    this.repainted = false;
    const starts = step < 1 && this.checkSlides ? vaseSlideStarts(this.items, this.vases, this.shifts, this.dishes) : undefined;
    this.checkSlides = building;
    for (const [uid, vase] of this.vases) {
      const shift = building ? undefined : this.shifts.get(uid);
      const { model } = vase;
      vase.tucked = !!shift?.hidden;
      model.visible = !this.hidden.has(uid) && !vase.tucked;
      const x = vase.home.x + (shift?.x ?? 0), y = vase.home.y + (shift?.dy ?? 0), z = vase.home.z + (shift?.z ?? 0);
      const p = model.position;
      if (p.x === x && p.y === y && p.z === z) continue;
      const blend = Math.max(step, starts?.get(uid) ?? 0);
      if (blend === 1 || vase.tucked || Math.abs(p.x - x) + Math.abs(p.z - z) < 0.0005) p.set(x, y, z);
      else {
        p.x += (x - p.x) * blend;
        // Clear the raised runner before sliding on, and settle only once back on the wood.
        p.y = Math.max(p.y, y);
        p.z += (z - p.z) * blend;
      }
      model.updateMatrixWorld(true);
    }
  }

  /** Visual lift only, in world units. The building and navigation floor stay flat. */
  barStepY(p: Point): number {
    for (const s of this.steps) if (p.x >= s.x && p.x < s.x + s.w && p.y >= s.y && p.y < s.y + s.h) return BAR_STEP_Y;
    return 0;
  }

  /** Block play can cover or uncover the boards without moving any furniture. */
  setBlockRoom(room: Room): void {
    this.room = room;
    if (room.kind !== 'shop') return;
    const next = barSteps(room, this.items, this.hidden);
    if (next.length !== this.steps.length || next.some((s, i) => s.x !== this.steps[i]!.x || s.y !== this.steps[i]!.y)) this.rebuildBatch();
  }
  private readonly avatarPx = { x: 0, y: 0 };
  private hidden = new Set<number>();
  /** Covered decorations stay in Build > Pieces even when the cupboard takes the tap. */
  private coveredWall = new Set<THREE.Group>();
  private wallsShow = true;
  /** FP1: which wall sides show now (not cut away); wall pieces hide with their own wall. */
  private readonly sideShows: Record<WallSide, boolean> = { back: true, front: false, left: true, right: true };
  /**
   * PERFORMANCE: every shown item drawn as one merged mesh per material; the per-item models stay for picking, bounds and hiding, their
   * merged meshes are not drawn themselves. Low floor pieces, TALL floor pieces (the fade candidates) and wall pieces are three batches,
   * so a fade change re-merges only the tall one (REVIEW M3).
   */
  private readonly batchFloor = new THREE.Group();
  private readonly batchTall = new THREE.Group();
  private readonly batchWall: Record<WallSide, THREE.Group> = { back: new THREE.Group(), front: new THREE.Group(), left: new THREE.Group(), right: new THREE.Group() };
  /**
   * DRAW1 22 DEC: the tavern's shell, doors, low pieces and wall pieces drawn as one (roomBatch.ts). The tall pieces stay their own batch: they
   * are merged again while you walk (a piece in front of you fades), and that must stay cheap.
   */
  private readonly still = new RoomBatch(() => (this.room.kind === 'shop' ? [this.world.group, this.doors, this.batchFloor, ...Object.values(this.batchWall)] : []));
  items: FurnitureItem[] = [];
  /** TRY IT ON (build/styleTrial3d.ts): a style the building wears on this screen only; `room` always stays the stored room. */
  private trial: StyleTrial | null = null;
  private rackOutfits = new Map<number, { look: AvatarLook; key: string }>();

  /** Local, ownership-checked outfits from the wardrobe. A model change must not signal a new inventory. */
  setRackOutfits(outfits: ReadonlyMap<number, AvatarLook>): void {
    if (!outfits.size && !this.rackOutfits.size) return;
    const next = new Map<number, { look: AvatarLook; key: string }>();
    if (!isPublicRoomId(this.room.id) && (this.room.kind === 'hotel' || this.room.kind === 'shop')) {
      for (const item of this.items) {
        if (item.typeId !== 'coat_rack' || item.ownerId !== this.room.ownerId) continue;
        const look = outfits.get(item.uid);
        if (look) next.set(item.uid, { look: { ...look }, key: JSON.stringify(look) });
      }
    }
    if (next.size === this.rackOutfits.size && [...next].every(([uid, entry]) => this.rackOutfits.get(uid)?.key === entry.key)) return;
    this.rackOutfits = next;
    this.syncModels();
  }

  constructor(
    scene: THREE.Scene,
    public room: Room,
    items: readonly FurnitureItem[],
    /** FIRST LOAD 4: known but not built (the game opens on the castle square): setRoom() or release() ends it. */
    private waiting = false,
  ) {
    this.world = firstWorld(room);
    this.doors = buildDoors(room);
    this.group.add(this.world.group, this.doors, this.batchFloor, this.batchTall, ...Object.values(this.batchWall), this.still);
    scene.add(this.group);
    this.setItems(items);
  }

  /** True while the room is known but nothing of it is built or drawn. */
  get held(): boolean {
    return this.waiting;
  }

  /** Builds the room that waited after all (the square did not come). */
  release(): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.items = [...this.items]; // who looked at the empty room looks again (the dog's place by the fire)
    this.syncModels();
    if (this.vases.size) this.onTableLayout?.();
    this.onWorldRebuilt?.();
  }

  /** The same room with one worn spot less (restore3d.ts): the building again, the furniture as it stands. */
  mended(room: Room): void {
    this.setRoom(room, this.items);
  }

  /** Swaps in another room (or the same room after an upgrade or new style): the building is rebuilt, the items follow. */
  setRoom(room: Room, items: readonly FurnitureItem[]): void {
    const sameRoom = room.id === this.room.id;
    this.waiting = false;
    this.still.release();
    this.group.remove(this.world.group, this.doors);
    disposeGeometry(this.world.group);
    disposeGeometry(this.doors);
    this.clearBatch();
    for (const m of this.models.values()) this.dropModel(m.model);
    this.models.clear();
    this.vases.clear();
    this.shifts.clear();
    this.rackOutfits.clear();
    this.fading = new Set();
    this.wholeInFront = false;
    this.fadePending = false;
    this.fadeLast.x = Number.NaN;
    this.room = room;
    // A trial never follows into another room, and ends once the stored room wears it.
    if (this.trial && (!sameRoom || wearsTrial(room, this.trial))) this.trial = null;
    const worn = wornRoom(room, this.trial);
    this.world = firstWorld(worn);
    this.doors = buildDoors(worn);
    this.group.add(this.world.group, this.doors);
    this.setItems(items);
    this.repainted = sameRoom && this.shifts.size > 0;
    this.onWorldRebuilt?.(); // T13C-5: the new room's night look and sky (a cellar's dark backdrop) follow at once
  }

  /** TRY IT ON: draws this room with a style on, or as it is stored (null). */
  setTrial(trial: StyleTrial | null): void {
    if (trial === this.trial) return;
    this.trial = trial;
    this.setRoom(this.room, this.items);
  }

  /** Shows these items of the current room (only changed ones are rebuilt). Items of other rooms and the bag are kept for lookups only. */
  setItems(all: readonly FurnitureItem[]): void {
    const items = all.filter((i) => i.roomId === this.room.id);
    this.items = items.map((i) => ({ ...i }));
    this.syncModels();
    if (this.vases.size) this.onTableLayout?.();
  }

  /** The shapes of the late pieces are in (models/playgroundFurniture.ts, showpieces.ts): only those are drawn again. */
  redrawLate(): void {
    this.syncModels();
  }

  private syncModels(): void {
    if (this.waiting) return;
    this.settingKey = undefined;
    const keep = new Set<number>();
    // RUG STACK 19 DEC: a rug laid over an older rug lies on top of it (no z-fighting); its lift is part of the model key.
    const lifts = rugLifts(this.items, this.room.id, rugThick);
    for (const item of this.items) {
      keep.add(item.uid);
      const under = item.onItemUid === null ? undefined : this.items.find((i) => i.uid === item.onItemUid);
      const rack = item.typeId === 'coat_rack' ? this.rackOutfits.get(item.uid) : undefined;
      // SHOP SET 25 DEC: a stall dressed with goods clears them as soon as the player puts something on it.
      const bare = BARE_TOP[item.typeId] !== undefined && this.items.some((i) => i.onItemUid === item.uid) ? BARE_TOP[item.typeId] : undefined;
      const key = `${bare ?? item.typeId}:${item.x}:${item.y}:${item.facing}:${item.onItemUid ?? ''}:${under ? `${under.x}:${under.y}:${under.facing}` : ''}:${item.rot ?? 0}:${item.wallSide ?? ''}:${item.z ?? 0}${rack ? ':' + rack.key : ''}:${lifts.get(item.uid) ?? 0}${playgroundLate(item.typeId) || showpieceLate(item.typeId) || mountedLate(item.typeId) ? ':late' : ''}`;
      const had = this.models.get(item.uid);
      if (had?.key === key) continue;
      if (had) this.dropModel(had.model);
      const type = getFurnitureType(item.typeId);
      const model = rack ? outfitDummy3d(rack.look) : furnitureModel(bare ?? item.typeId, type.w, type.d);
      if (bare) model.userData.typeId = item.typeId;
      const p = itemPose3d(this.room, item, type, under ? surfaceY(under.typeId) : null);
      model.position.set(p.x, p.y + (lifts.get(item.uid) ?? 0), p.z);
      const side = type.wall ? wallSideOf(item) : 'back';
      // TAVERN LOOK 13 DEC: the register on a bar turns its keys and window to the staff side (staffFacing.ts; look only).
      const staffYaw = type.wall ? null : staffFacingYaw(item.typeId, under);
      model.rotation.y = type.wall ? WALL_YAW[side] : freeYaw(staffYaw ?? YAW[item.facing], item.rot);
      model.userData.uid = item.uid;
      // Lamps and fires: their lit glass and embers stay out of the batch so itemUse3d can dim them when off.
      if (hasOnOff(type)) markGlowParts(model);
      this.group.add(model);
      this.vases.delete(item.uid);
      this.shifts.delete(item.uid);
      const movable = this.room.kind === 'shop' && isTableProp(item);
      if (movable) this.vases.set(item.uid, { model, home: model.position.clone(), tucked: false });
      const parts = type.wall === true || movable ? [] : occluderPartsOf(model);
      this.models.set(item.uid, { model, key, wall: type.wall === true, placedY: model.position.y, side, typeId: item.typeId, tall: parts.length > 0, parts });
    }
    // CELLAR 24 DEC: the vault's own pieces (shared cellarFixtures.ts) under a uid no item has: same batch, same fade, never picked.
    for (const [i, f] of cellarFixtures(this.room, this.items).entries()) {
      const uid = -1 - i;
      const key = `${f.id}:${f.rect.x}:${f.rect.y}`;
      keep.add(uid);
      const had = this.models.get(uid);
      if (had?.key === key) continue;
      if (had) this.dropModel(had.model);
      const model = cellarWorkModel(f.id);
      model.position.set((f.rect.x + f.rect.w / 2) / U, 0, (f.rect.y + f.rect.h / 2) / U);
      model.userData.uid = uid;
      this.group.add(model);
      const parts = occluderPartsOf(model);
      this.models.set(uid, { model, key, wall: false, placedY: 0, side: 'back', typeId: f.id, tall: parts.length > 0, parts });
    }
    for (const [uid, m] of this.models) {
      if (keep.has(uid)) continue;
      this.dropModel(m.model);
      this.models.delete(uid);
      this.vases.delete(uid);
      this.shifts.delete(uid);
      this.rackOutfits.delete(uid);
      this.fading.delete(uid);
    }
    this.behindBarZones = this.room.kind === 'shop' ? [...staffZones(this.items, this.room.id), ...[kitchenZone(this.room)].filter((z): z is Rect => z !== null)] : [];
    this.fadeLast.x = Number.NaN;
    this.shellYield();
    this.rebuildBatch();
    this.applyVisibility();
    this.world.shellPools?.(lightPoolPlan(this.items, this.room.id));
  }

  /** TAVERN LOOK 13 DEC (plan S3): the room shell's shelves and pans step aside for every placed wall item (its model's box). */
  private shellYield(redress = false): void {
    this.coveredWall.clear();
    if (!redress && !this.world.shellYield && this.world.shellKey === undefined) return;
    // A previous fit was temporary. Recheck the player's chosen height before merging the wall batch.
    for (const m of this.models.values()) if (m.wall) m.model.position.y = m.placedY;
    this.group.updateMatrixWorld(true);
    // KITCHEN APART (owner 15 Dec): a stove stands with its back to the kitchen's back wall, so the fixed hearth gives way to it like to a
    // wall item (wallSpans only counts boxes within WALL_REACH of the wall; a stove further in the room changes nothing).
    const yieldsTo = (m: { wall: boolean; typeId: string }): boolean => m.wall || (this.room.kind === 'shop' && getFurnitureType(m.typeId).cooks === true);
    // TAVERN CLUTTER 18 DEC (owner: things stood inside each other): every other FLOOR piece counts too, tagged floor: the shelves, pegs, pans
    // and hung food fold away behind it and the bread oven gives way, so no built-in prop stands inside a placed piece.
    const boxes = [...this.models.values()].map((m) => ({ b: new THREE.Box3().setFromObject(m.model, true), floor: !yieldsTo(m), wall: m.wall, model: m.model }));
    if (this.room.kind === 'shop') {
      liftWallDecor(boxes);
      // A low barrel may overlap a curtain's bounding box. Only hide hooks the placement rule would refuse.
      for (const item of this.items) {
        const m = this.models.get(item.uid);
        if (m?.wall && wallHookBlocked(this.room, this.items, item, m.typeId)) this.coveredWall.add(m.model);
      }
    }
    const items = boxes.filter(({ b }) => !b.isEmpty()).map(({ b, floor }) => ({ minX: b.min.x, maxX: b.max.x, minY: b.min.y, maxY: b.max.y, minZ: b.min.z, maxZ: b.max.z, ...(floor ? { floor: true } : {}) }));
    // T13C-1: the fixed shell parts (kitchen hearth, cellar ribs and casks) are laid out round the wall items: rebuild when that changes.
    if (redress || (this.world.shellKey !== undefined && shellPlanKey(shellPlan(this.room, items)) !== this.world.shellKey)) {
      if (redress) this.still.release();
      this.group.remove(this.world.group);
      disposeGeometry(this.world.group);
      this.world = buildWorld(wornRoom(this.room, this.trial), items);
      this.group.add(this.world.group);
      this.still.refresh();
      this.onWorldRebuilt?.();
    }
    this.world.shellYield?.(items);
  }

  /** Replace the seasonal scenery alone. Furniture, doors, walking and interactions stay in place. */
  refreshSeason(): void {
    if (this.waiting || (this.room.kind !== 'shop' && this.room.kind !== 'farm' && this.room.shape !== 'carnival_grounds')) return;
    this.shellYield(true);
    this.world.shellPools?.(lightPoolPlan(this.items, this.room.id));
  }

  /** T13C-1: called after the building was rebuilt for the wall items (the owner re-applies night and day to the new world). */
  onWorldRebuilt: (() => void) | null = null;

  /** A model leaves the room for good: its flames leave the shared flicker list (kit.flames), its glow material copies are freed. */
  private dropModel(model: THREE.Group): void {
    this.group.remove(model);
    dropFlames(model);
    disposeGlowParts(model);
  }

  /** Items not drawn now (one being moved and what stands on it). */
  setHidden(uids: ReadonlySet<number>): void {
    const same = uids.size === this.hidden.size && [...uids].every((u) => this.hidden.has(u));
    this.hidden = new Set(uids);
    if (!same) this.rebuildBatch();
    this.applyVisibility();
  }

  /** Call every frame with the camera's ground direction: wall items and doors hide while their back wall is cut away. */
  cutaway(g: { x: number; z: number }): void {
    const show = backWallsShow(g.z, Math.hypot(g.x, g.z));
    let changed = show !== this.wallsShow;
    this.wallsShow = show;
    for (const s of WALL_SIDES) {
      const on = s === 'back' ? show : wallShows(s, g.x, g.z);
      if (on !== this.sideShows[s]) changed = true;
      this.sideShows[s] = on;
    }
    if (changed) this.applyVisibility();
  }

  get backWallsShow(): boolean {
    return this.wallsShow;
  }

  /** FP1: true while the wall of this side shows (not cut away). */
  wallSideShows(side: WallSide): boolean {
    return this.sideShows[side];
  }

  /** Build > Pieces can explain a blocked hook independently of camera rotation and dragging. */
  wallCovered(uid: number): boolean {
    const piece = this.models.get(uid);
    return !!piece?.wall && this.coveredWall.has(piece.model);
  }

  private applyVisibility(): void {
    for (const [uid, m] of this.models) m.model.visible = !this.hidden.has(uid) && !this.vases.get(uid)?.tucked && (!m.wall || (this.sideShows[m.side] && !this.coveredWall.has(m.model)));
    // KITCHEN APART step 2: a door hides with its own wall (a west-wall door: userData.wallSide 'left', doors3d.ts), else with the back walls.
    // DOORS D1: the light mats lie on the floor (userData.onFloor) and always show.
    for (const d of this.doors.children) d.visible = d.userData.onFloor ? true : d.userData.wallSide ?this.sideShows[d.userData.wallSide as WallSide] : this.wallsShow;
    for (const s of WALL_SIDES) this.batchWall[s].visible = this.sideShows[s];
  }

  private static clear(b: THREE.Group): void {
    for (const c of [...b.children]) {
      if (c instanceof THREE.Mesh) c.geometry.dispose();
      b.remove(c);
    }
  }

  private clearBatch(): void {
    this.still.release();
    RoomView3d.clear(this.batchFloor);
    RoomView3d.clear(this.batchTall);
    for (const s of WALL_SIDES) RoomView3d.clear(this.batchWall[s]);
  }

  /** GH-NEXT: the Grand Hotel's shared rooms (public ids) merge lite: one-segment rounding + a coarse shadow proxy (mergeStatic.ts). L5: the tavern too. */
  private lite(tiled = false): MergeOptions {
    // HOTEL 10 DEC: the own hotel room too, and lite batches are split into ROOM_CHUNK tiles (frustum culling).
    const lite = isPublicRoomId(this.room.id) || this.room.kind === 'shop' || this.room.kind === 'hotel' || (this.room.kind === 'cellar' && tavernLeanOn());
    // HOTEL 13 DEC: the Grand Hotel (lobby, landings) also merges LEAN (hidden faces gone, part-by-part shadows; same picture).
    // CELLAR 13 DEC: the tavern's furniture merges lean too, untiled (its budget is short of draw calls, not triangles).
    const tavern = (this.room.kind === 'shop' || this.room.kind === 'cellar') && tavernLeanOn();
    const lean = this.room.shape.startsWith('grand_') || tavern;
    return lite ? { lite, lean, chunk: ROOM_CHUNK, untiled: tavern && !tiled, house: this.room.kind === 'shop', ...(this.room.kind === 'shop' ? { paint: 'furniture' as const } : {}) } : { lite };
  }

  /** Rebuilds all merged item meshes (after items or the hidden set change; never per frame). */
  private rebuildBatch(): void {
    if (this.waiting) return;
    this.clearBatch();
    this.group.updateMatrixWorld(true);
    this.steps = barSteps(this.room, this.items, this.hidden);
    const floor = barStepMeshes(this.steps);
    const wall: Record<WallSide, THREE.Mesh[]> = { back: [], front: [], left: [], right: [] };
    for (const [uid, m] of this.models) {
      if (m.tall || this.vases.has(uid)) continue;
      const meshes = staticMeshes(m.model);
      for (const mesh of meshes) {
        mesh.visible = false;
        // A piece that was a fade candidate before a tilt: merge its solid look, never a see-through copy.
        if (mesh.userData.solidMat) mesh.material = mesh.userData.solidMat as THREE.Material;
      }
      if (!this.hidden.has(uid) && !this.coveredWall.has(m.model)) (m.wall ? wall[m.side] : floor).push(...meshes);
    }
    const lite = this.lite();
    mergeInto(floor, this.batchFloor, lite);
    for (const s of WALL_SIDES) mergeInto(wall[s], this.batchWall[s], lite);
    if (this.room.kind === 'shop' || this.room.kind === 'cellar') this.shade();
    this.rebuildTall();
    this.still.refresh();
  }

  /** DRAW1 22 DEC: the soft contact shadows under the standing pieces (contactShade.ts; since 24 Dec in the cellar too), part of the low batch (cleared with it). */
  private shade(): void {
    const lifts = rugLifts(this.items, this.room.id, rugThick);
    const rugs = this.items.filter((i) => i.onItemUid === null && isRugType(i.typeId) && !this.hidden.has(i.uid)).map((i) => ({ r: footprintRect(i), top: (lifts.get(i.uid) ?? 0) + rugThick(i.typeId) }));
    const spots: ShadeSpot[] = [];
    for (const i of this.items) {
      const m = this.models.get(i.uid);
      if (!m || m.wall || i.onItemUid !== null || isRugType(i.typeId) || this.hidden.has(i.uid)) continue;
      const f = footprintRect(i);
      const y = Math.max(0.006, ...rugs.filter((g) => rectsOverlap(g.r, f)).map((g) => g.top + 0.006));
      const s = shadeSpotOf(m.model, y);
      if (s) spots.push(s);
    }
    for (const [uid, m] of this.models) {
      const s = uid < 0 ? shadeSpotOf(m.model, 0.006) : null;
      if (s) spots.push(s);
    }
    const walls = wallRuns(this.room).map((r): ShadeWall => {
      const [l, a, b] = [r.line / BUILD_CELL, r.from / BUILD_CELL, r.to / BUILD_CELL];
      const flat = r.side === 'back' || r.side === 'front';
      const into = r.side === 'back' || r.side === 'left' ? 1 : -1;
      return flat ? { x0: a, z0: l, x1: b, z1: l, nx: 0, nz: into } : { x0: l, z0: a, x1: l, z1: b, nx: into, nz: 0 };
    });
    const mesh = contactShades(spots, walls);
    if (mesh) this.batchFloor.add(mesh);
  }

  /** Rebuilds only the tall floor pieces' batch: a see-through piece is drawn as its own meshes with the faded copies, the rest merged. */
  private rebuildTall(): void {
    RoomView3d.clear(this.batchTall);
    this.group.updateMatrixWorld(true);
    const tall: THREE.Mesh[] = [];
    for (const [uid, m] of this.models) {
      if (!m.tall) continue;
      const meshes = staticMeshes(m.model);
      const fade = this.fading.has(uid) && !this.hidden.has(uid) && !this.staysWhole(m.typeId);
      for (const mesh of meshes) {
        const solid = (mesh.userData.solidMat ??= mesh.material) as THREE.Material;
        mesh.material = fade ? fadedMaterial(solid) : solid;
        mesh.visible = fade;
      }
      // Its flame fades with it, else a solid fire hangs in the air (tester 28 Dec, the fire dragon).
      if (m.model.userData.flameFaded !== fade) {
        m.model.userData.flameFaded = fade;
        for (const f of flames) {
          if (!inside(f.mesh, m.model)) continue;
          f.mesh.material = fade ? fadedFlameMaterial(FADE_OPACITY) : flameMaterial();
        }
      }
      if (!this.hidden.has(uid) && !fade) tall.push(...meshes);
    }
    if (this.room.kind === 'shop') tall.push(...barFront(this.items, this.hidden, this.fading));
    mergeInto(tall, this.batchTall, this.lite(true));
  }

  /**
   * CELLAR 24 DEC (playtest: three brown lids in the air, a dark blot over the doll): barrels are many layers deep, so see-through they turned
   * into a dark smear, and the heads and taps on them (tavern/caskHeads3d.ts) stayed solid. A cellar piece and any keg rack stay whole
   * and the doll itself shows through (avatarBehind, core/avatarXray3d.ts), like in town.
   */
  private staysWhole(typeId: string): boolean {
    return this.room.kind === 'cellar' || getFurnitureType(typeId).casks === true;
  }

  /** True while a piece that stays whole stands between the camera and the avatar: the doll shows through it. */
  get avatarBehind(): boolean {
    return this.wholeInFront;
  }

  /**
   * Call every frame with the avatar (world units) and the camera's ground direction: tall floor items in front of the avatar fade.
   * REVIEW 2 DEC M3: it looks again only after the avatar moved or the camera turned (fadeScanDue), allocates nothing while the set
   * stays the same, keeps a faded piece until the ray clearly misses it (fadeWanted, hysteresis), changes the set at most once per
   * FADE_REBUILD_MS (a change found sooner waits for its slot) and then re-merges only the tall batch. The working bar pieces stay solid
   * while the avatar works behind the bar or in the kitchen (fadeKept).
   */
  fadeBlockers(avatar: { x: number; z: number }, g: { x: number; z: number }, nowMs: number): void {
    this.world.seeThrough?.(avatar, g);
    const last = this.fadeLast;
    if (!this.fadePending && !fadeScanDue(last, avatar, g)) return;
    if (nowMs - this.fadeAt < FADE_REBUILD_MS) {
      // Too soon after the last change: look again once the slot opens (the avatar may have stopped by then).
      this.fadePending = true;
      return;
    }
    last.x = avatar.x;
    last.z = avatar.z;
    last.gx = g.x;
    last.gz = g.z;
    this.fadePending = false;
    this.avatarPx.x = avatar.x * U;
    this.avatarPx.y = avatar.z * U;
    const behindBar = this.behindBarZones.length > 0 && inStaffZone(this.behindBarZones, this.avatarPx);
    let changed = false;
    this.wholeInFront = false;
    for (const [uid, m] of this.models) {
      if (!m.tall) continue;
      const was = this.fading.has(uid);
      const want = !this.hidden.has(uid) && !fadeKept(m.typeId, behindBar) &&
        (m.typeId === 'prep_table' ? prepTableHidesBody(was, m.parts, avatar, g) : fadeWantedParts(was, m.parts, avatar, g));
      const whole = this.staysWhole(m.typeId);
      if (want && whole) this.wholeInFront = true;
      if (want === was) continue;
      if (!whole) changed = true; // a whole piece needs no new batch
      if (want) this.fading.add(uid);
      else this.fading.delete(uid);
    }
    if (!changed) return;
    this.fadeAt = nowMs;
    this.rebuildTall();
  }

  /** The uids drawn see-through now (tests and the e2e hook). */
  get fadingUids(): ReadonlySet<number> {
    return this.fading;
  }

  item(uid: number): FurnitureItem | undefined {
    return this.items.find((i) => i.uid === uid);
  }

  model(uid: number): THREE.Group | undefined {
    return this.models.get(uid)?.model;
  }

  /** A look only (the crooked start table of the bar-start trial): turns and tips one item's model once; a move rebuilds it straight. */
  tilt(uid: number, yaw: number, roll: number): void {
    const m = this.models.get(uid)?.model;
    if (!m || m.userData.tilted === true) return;
    m.userData.tilted = true;
    m.rotation.y += yaw;
    m.rotation.z = roll;
    const entry = this.models.get(uid);
    if (entry && !entry.wall) {
      entry.parts = occluderPartsOf(m);
      entry.tall = entry.parts.length > 0;
      if (!entry.tall) this.fading.delete(uid);
    }
    this.rebuildBatch();
  }

  private shownModels(except?: ReadonlySet<number>): THREE.Object3D[] {
    return [...this.models.entries()].filter(([uid, m]) => m.model.visible && !except?.has(uid)).map(([, m]) => m.model);
  }

  private static uidOf(o: THREE.Object3D | null): number | null {
    while (o && o.userData.uid === undefined) o = o.parent;
    return o ? (o.userData.uid as number) : null;
  }

  /** The nearest item hit by the ray (an item on a surface wins over the surface: it is hit first). */
  pick(ray: THREE.Raycaster): FurnitureItem | null {
    const uid = RoomView3d.uidOf(ray.intersectObjects(this.shownModels(), true)[0]?.object ?? null);
    return uid === null ? null : (this.item(uid) ?? null);
  }

  /** The Inn door whose picture the ray hits, or null. */
  pickDoor(ray: THREE.Raycaster): string | null {
    return pickDoorId(this.doors, ray);
  }

  /** The floor point under the ray, in world px (null = not on the floor). */
  floorPoint(ray: THREE.Raycaster): Point | null {
    const hit = ray.intersectObjects(this.world.floor, false)[0];
    return hit ? { x: hit.point.x * U, y: hit.point.z * U } : null;
  }

  /** The ground plane point under the ray (also off the floor), world px. */
  groundPoint(ray: THREE.Raycaster): Point | null {
    const p = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? { x: p.x * U, y: p.z * U } : null;
  }

  /** Where the ray meets the top of a surface piece (bar, table, prep table), world px, or null. `except`: items not to hit (the one being moved). */
  surfacePoint(ray: THREE.Raycaster, except?: ReadonlySet<number>): Point | null {
    for (const hit of ray.intersectObjects(this.shownModels(except), true)) {
      const uid = RoomView3d.uidOf(hit.object);
      const item = uid === null ? undefined : this.item(uid);
      if (!item || !getFurnitureType(item.typeId).surface) continue;
      // Down onto the top plane, so the point is the one the eye sees on the top (not the front face).
      const top = new THREE.Vector3();
      if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -surfaceY(item.typeId)), top)) return { x: top.x * U, y: top.z * U };
    }
    return null;
  }

  /**
   * FP1: where the ray meets the TOP of the first piece it hits that has one (tables, bar pieces, shelves, the mantel), world px, pulled onto the top's
   * rectangle so a hit on the piece's front still lands on it. Null when the first solid thing under the ray has no top. Small decor in the way is looked through.
   */
  topPoint(ray: THREE.Raycaster, except?: ReadonlySet<number>): Point | null {
    for (const hit of ray.intersectObjects(this.shownModels(except), true)) {
      const uid = RoomView3d.uidOf(hit.object);
      const item = uid === null ? undefined : this.item(uid);
      if (!item) continue;
      const type = getFurnitureType(item.typeId);
      if (type.placeFree) continue;
      const rect = topRect(item, type);
      if (!rect) return null;
      const top = new THREE.Vector3();
      if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -surfaceY(item.typeId)), top)) return null;
      return { x: Math.min(rect.x + rect.w, Math.max(rect.x, top.x * U)), y: Math.min(rect.y + rect.h, Math.max(rect.y, top.z * U)) };
    }
    return null;
  }

  /**
   * FP1: the wall face under the ray, on ANY side whose wall shows now (back, left, right, front): the nearest hit inside a run (half a cell of slack
   * along it, up to the wall's height). Null when the ray meets no shown wall.
   */
  wallHit(ray: THREE.Raycaster): WallHit | null {
    let best: (WallHit & { d: number }) | null = null;
    const p = new THREE.Vector3();
    for (const run of wallRuns(this.room)) {
      if (!this.sideShows[run.side]) continue;
      const upright = run.side === 'back' || run.side === 'front';
      const sign = run.side === 'back' || run.side === 'left' ? 1 : -1;
      const at = run.line / U + sign * WALL_FACE;
      const plane = upright ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -at) : new THREE.Plane(new THREE.Vector3(1, 0, 0), -at);
      if (!ray.ray.intersectPlane(plane, p)) continue;
      const a = (upright ? p.x : p.z) * U;
      if (a < run.from - 16 || a > run.to + 16 || p.y < -0.3 || p.y > 2.6) continue;
      const d = p.distanceTo(ray.ray.origin);
      if (!best || d < best.d) best = { side: run.side, run, along: Math.min(run.to, Math.max(run.from, a)), h: Math.min(2.2, Math.max(0, p.y)), d };
    }
    return best ? { side: best.side, run: best.run, along: best.along, h: best.h } : null;
  }

  /** The top centre of an item (for markers and gauges), world units. */
  topOf(uid: number): THREE.Vector3 | null {
    const m = this.models.get(uid)?.model;
    if (!m) return null;
    const box = new THREE.Box3().setFromObject(m);
    return new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);
  }

  /** The world bounds of a placed item, null when it is not drawn here. */
  boundsOf(uid: number): THREE.Box3 | null {
    const m = this.models.get(uid)?.model;
    return m ? new THREE.Box3().setFromObject(m) : null;
  }

  /** Where an item stands on the floor (its footprint centre), world px. */
  centreOf(uid: number): Point | null {
    const m = this.models.get(uid)?.model;
    return m ? { x: m.position.x * U, y: m.position.z * U } : null;
  }
}

/** The screen rectangle (CSS px) that an object covers, for the HTML bars that float above it. */
export function screenRectOf(o: THREE.Object3D, toScreen: (p: THREE.Vector3) => { x: number; y: number }): Rect | null {
  const box = new THREE.Box3().setFromObject(o);
  if (box.isEmpty()) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        const s = toScreen(new THREE.Vector3(x, y, z));
        x0 = Math.min(x0, s.x);
        y0 = Math.min(y0, s.y);
        x1 = Math.max(x1, s.x);
        y1 = Math.max(y1, s.y);
      }
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
