// The hotel-only pieces of a public room in 3D (GH2 / GH3): the desk, the fire bowl and its ONE real light, the lift gate, the notice board,
// the portraits, the newcomer corner, the dance rug (lobby) and the 7 doorways with their plates (landings). The registered furniture (sofas,
// stools, lamps ...) is drawn by RoomView3d as usual; these come from shared/data/hotelRooms.json and are merged into one mesh per material
// (floor group + wall group, the wall group hides with the cut-away back wall). Invisible boxes are the tap targets. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, HOTEL_LOBBY_ID, doorZoneRect, liftSpotRect, lobbyZone, hotelLookup, isHotelType, type LandingDoor, type PublicScene } from '@pixel-hotel/shared';
import { stepMat, type DoorMat } from '../room/doorMats3d.ts';
import { YAW } from '../core/facing.ts';
import { dropFlames, hex, reducedMotion, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { bx } from '../models/common.ts';
import { DESK_TOP, hotelModel, landingDoorway } from '../models/hotel.ts';
import { mergeInto, mergeStatic, ROOM_CHUNK } from '../room/mergeStatic.ts';
import { itemPose3d, WALL_FACE } from '../room/itemPose.ts';
import { plateAtlas, plateFace } from './plates3d.ts';

/** What a tap on a hotel piece means (hotel3d.ts acts on it). */
export type HotelHit = { kind: 'piece'; typeId: string; uid: number } | { kind: 'door'; slot: number };

export interface HotelProps {
  readonly group: THREE.Group;
  /** The hotel piece or landing door under a ray (invisible boxes), or null. */
  pick(ray: THREE.Raycaster): HotelHit | null;
  /** NEAR CUE: every piece with a tap box: where it stands and how big it is (units). */
  things(): { hit: HotelHit; x: number; z: number; hw: number; hd: number; h: number }[];
  /** Per frame: the wall pieces hide while their back wall is cut away; sparks fly. */
  update(backWallsShow: boolean): void;
  /** GH-NEXT lobby life: a tap on the fire bowl sends a burst of sparks up (none with reduced motion). False = no fire here. */
  sparks(): boolean;
  dispose(): void;
}

const hitMat = new THREE.MeshBasicMaterial({ visible: false });
/** How far a landing doorway stands out from the back wall (units). */
const DOOR_OUT = 0.14;
/** Fire-bowl sparks: how many per tap, their life (s) and the pull down (units / s^2). */
const SPARKS = 16;
const SPARK_LIFE = 1.1;
const SPARK_FALL = 2.4;

/** Only the lobby has a separate lift. On both landings the bottom doorway is the lift. */
export function hotelMats(scene: PublicScene): DoorMat[] {
  const lobby = scene.place === 'lobby';
  // Lift the arrows above the 0.06-high red mat at the bottom door (world.ts).
  const door = { ...stepMat(lobby ? 'square' : 'landing', doorZoneRect(scene.room), 'down'), ground: 0.04 };
  return lobby ? [door, stepMat('landing', liftSpotRect(), 'up')] : [door];
}

/** Builds the pieces of this scene (and the doors of a landing) under `parent`. */
export function buildHotelProps(parent: THREE.Object3D, scene: PublicScene, doors: readonly LandingDoor[] = []): HotelProps {
  const group = new THREE.Group();
  group.name = 'hotelProps';
  const floor = new THREE.Group();
  const wall = new THREE.Group();
  const nook = scene.room.id === HOTEL_LOBBY_ID ? lobbyZone('story') : null;
  if (nook) {
    // One cloth from the high chair to the bench, with an open book woven into the centre.
    const x = (nook.x + nook.w / 2) / U;
    const z = (nook.y + nook.h / 2) / U;
    const w = nook.w / U - 0.12;
    const d = nook.h / U - 0.12;
    bx(floor, w, 0.012, d, 'plum', x, 0, z, 0);
    bx(floor, w - 0.14, 0.006, d - 0.14, 'gold', x, 0.012, z, 0);
    bx(floor, w - 0.24, 0.006, d - 0.24, 'crimson', x, 0.018, z, 0);
    bx(floor, 1.18, 0.006, 0.78, 'plum', x, 0.024, z, 0);
    for (const side of [-1, 1]) {
      bx(floor, 0.48, 0.005, 0.59, 'cream', x + side * 0.27, 0.03, z, 0);
      for (const line of [-0.12, 0.04]) bx(floor, 0.31, 0.004, 0.045, 'oak', x + side * 0.27, 0.035, z + line, 0);
    }
  }
  const hits = new THREE.Group();
  group.add(floor, wall, hits);
  const owned: { dispose(): void }[] = [];
  /** The fire bowl's ember bed (world units), when the scene has one. */
  let fire: THREE.Vector3 | null = null;
  const floorHits: THREE.Mesh<THREE.BoxGeometry>[] = [];
  const activeHits = () => wall.visible ? hits.children as THREE.Mesh<THREE.BoxGeometry>[] : floorHits;
  const addHit = (hit: HotelHit, box: THREE.Box3, onWall: boolean): void => {
    const size = box.getSize(new THREE.Vector3());
    const geo = new THREE.BoxGeometry(Math.max(0.3, size.x), Math.max(0.3, size.y), Math.max(0.3, size.z));
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    box.getCenter(m.position);
    m.userData.hit = hit;
    hits.add(m);
    if (!onWall) floorHits.push(m);
  };

  for (const item of scene.items) {
    if (!isHotelType(item.typeId)) continue;
    const type = hotelLookup(item.typeId);
    const under = item.onItemUid === null ? undefined : scene.items.find((i) => i.uid === item.onItemUid);
    const top = under ? (isHotelType(under.typeId) ? DESK_TOP : (SURFACE_Y[under.typeId] ?? 0.8)) : null;
    const model = hotelModel(item.typeId, type.w, type.d);
    const p = itemPose3d(scene.room, item, type, top);
    model.position.set(p.x, p.y, p.z);
    model.rotation.y = type.wall ? 0 : YAW[item.facing];
    (type.wall ? wall : floor).add(model);
    model.updateMatrixWorld(true);
    if (item.typeId === 'fire_bowl') fire = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3()).setY(p.y + 0.5);
    if (item.typeId === 'fiddle_rug' || item.typeId === 'welcome_chest') continue; // scenery only
    addHit({ kind: 'piece', typeId: item.typeId, uid: item.uid }, new THREE.Box3().setFromObject(model), !!type.wall);
  }

  // Landing doors: a doorway on the back wall over each door's two cells, the plate over it (one atlas for the landing).
  if (doors.length > 0) {
    const atlas = plateAtlas(doors);
    const face = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.6 });
    owned.push(atlas, face);
    // The 7 plate faces share the atlas material: merged into ONE mesh (one draw call), kept out of the static merge.
    const faces = new THREE.Group();
    const holder = new THREE.Group();
    holder.userData.dynamic = true;
    wall.add(faces, holder);
    for (const d of doors) {
      const g = landingDoorway(d.plate.mat as Parameters<typeof landingDoorway>[0], d.plate.own);
      // DOOR_OUT clear of the back wall: the building's wall windows (world.ts) stick 0.13 into the room and would show through the door.
      g.position.set((d.col * BUILD_CELL + BUILD_CELL) / U, 0, WALL_FACE + DOOR_OUT);
      wall.add(g);
      const plateFrame = hotelModel('door_plate', 40, 4);
      plateFrame.position.set(g.position.x, 1.9, WALL_FACE + DOOR_OUT + 0.1);
      wall.add(plateFrame);
      const pf = plateFace(face, d.slot, doors.length);
      pf.position.set(g.position.x, 2.11, WALL_FACE + DOOR_OUT + 0.125);
      faces.add(pf);
      g.updateMatrixWorld(true);
      addHit({ kind: 'door', slot: d.slot }, new THREE.Box3().setFromObject(g), true);
    }
    group.updateMatrixWorld(true);
    const plates = [...faces.children] as THREE.Mesh[];
    for (const m of mergeInto(plates, holder)) {
      m.castShadow = false;
      owned.push(m.geometry);
    }
    for (const p of plates) p.geometry.dispose();
    faces.removeFromParent();
  }

  parent.add(group);
  // Pieces on the back wall cast no shadow (it would only fall on the wall itself): no shadow-pass draw calls for them.
  wall.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  // GH-NEXT: lite merge (one-segment rounding; the floor pieces cast through one coarse shadow proxy, room/mergeStatic.ts).
  mergeStatic(floor, { lite: true, lean: true, chunk: ROOM_CHUNK });
  mergeStatic(wall, { lite: true, lean: true, chunk: ROOM_CHUNK });
  // Merged meshes own their geometry (the template buffers left with the originals).
  for (const g of [floor, wall]) g.traverse((o) => o instanceof THREE.Mesh && o.material !== hitMat && !o.userData.dynamic && owned.push(o.geometry));

  // Sparks: ONE small instanced mesh, drawn only while a burst flies (one draw call then, none otherwise).
  const sparkMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.07, 0),
    new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
    SPARKS,
  );
  sparkMesh.visible = false;
  sparkMesh.setColorAt(0, new THREE.Color(hex('butter'))); // the colour buffer exists from the start: no shader rebuild on the first tap
  sparkMesh.frustumCulled = false;
  sparkMesh.raycast = () => {};
  sparkMesh.userData.dynamic = true;
  owned.push(sparkMesh.geometry, sparkMesh.material as THREE.Material);
  group.add(sparkMesh);
  const flying = Array.from({ length: SPARKS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  let burstAt = -1;
  const m4 = new THREE.Matrix4();
  const tint = new THREE.Color();
  const hot = new THREE.Color(hex('butter'));
  const cool = new THREE.Color(hex('orange'));

  return {
    group,
    sparks() {
      if (!fire) return false;
      if (reducedMotion()) return true;
      burstAt = performance.now() / 1000;
      for (const s of flying) {
        const a = Math.random() * Math.PI * 2;
        const v = 0.25 + Math.random() * 0.55;
        Object.assign(s, { x: fire.x + Math.cos(a) * 0.12, y: fire.y, z: fire.z + Math.sin(a) * 0.12, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 1.3, vz: Math.sin(a) * v });
      }
      sparkMesh.visible = true;
      return true;
    },
    pick(ray) {
      const hit = ray.intersectObjects(activeHits(), false)[0];
      return (hit?.object.userData.hit as HotelHit | undefined) ?? null;
    },
    things: () =>
      activeHits().map((m) => {
        const { width, height, depth } = m.geometry.parameters;
        return { hit: m.userData.hit as HotelHit, x: m.position.x, z: m.position.z, hw: width / 2, hd: depth / 2, h: m.position.y + height / 2 };
      }),
    update(show) {
      wall.visible = show;
      if (!sparkMesh.visible) return;
      const now = performance.now() / 1000;
      const k = (now - burstAt) / SPARK_LIFE;
      if (k >= 1) {
        sparkMesh.visible = false;
        return;
      }
      for (const [i, s] of flying.entries()) {
        // Each spark shrinks out on its own beat; the colour cools from butter to orange.
        const life = Math.max(0, 1 - k * (0.8 + (i % 5) * 0.1));
        const a = now - burstAt; // by the clock, not per frame: the same flight at any frame rate
        m4.makeScale(life, life, life).setPosition(s.x + s.vx * a, s.y + s.vy * a - 0.5 * SPARK_FALL * a * a, s.z + s.vz * a);
        sparkMesh.setMatrixAt(i, m4);
        sparkMesh.setColorAt(i, tint.copy(hot).lerp(cool, k));
      }
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      dropFlames(group);
      for (const o of owned) o.dispose();
    },
  };
}
