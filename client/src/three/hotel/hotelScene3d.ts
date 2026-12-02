// The hotel-only pieces of a public room in 3D (GH2 / GH3): the desk, the fire bowl and its ONE real light, the lift gate, the notice board,
// the portraits, the newcomer corner, the dance rug (lobby) and the 7 doorways with their plates (landings). The registered furniture (sofas,
// stools, lamps ...) is drawn by RoomView3d as usual; these come from shared/data/hotelRooms.json and are merged into one mesh per material
// (floor group + wall group, the wall group hides with the cut-away back wall). Invisible boxes are the tap targets. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, hotelLookup, isHotelType, type LandingDoor, type PublicScene } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { dropFlames, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { DESK_TOP, hotelModel, landingDoorway } from '../models/hotel.ts';
import { mergeInto, mergeStatic } from '../room/mergeStatic.ts';
import { itemPose3d, WALL_FACE } from '../room/itemPose.ts';
import { plateAtlas, plateFace } from './plates3d.ts';

/** What a tap on a hotel piece means (hotel3d.ts acts on it). */
export type HotelHit = { kind: 'piece'; typeId: string; uid: number } | { kind: 'door'; slot: number };

export interface HotelProps {
  readonly group: THREE.Group;
  /** The hotel piece or landing door under a ray (invisible boxes), or null. */
  pick(ray: THREE.Raycaster): HotelHit | null;
  /** Per frame: the wall pieces hide while their back wall is cut away. */
  update(backWallsShow: boolean): void;
  dispose(): void;
}

const hitMat = new THREE.MeshBasicMaterial({ visible: false });
/** How far a landing doorway stands out from the back wall (units). */
const DOOR_OUT = 0.14;

/** Builds the pieces of this scene (and the doors of a landing) under `parent`. */
export function buildHotelProps(parent: THREE.Object3D, scene: PublicScene, doors: readonly LandingDoor[] = []): HotelProps {
  const group = new THREE.Group();
  const floor = new THREE.Group();
  const wall = new THREE.Group();
  const hits = new THREE.Group();
  group.add(floor, wall, hits);
  const owned: { dispose(): void }[] = [];
  const addHit = (hit: HotelHit, box: THREE.Box3): void => {
    const size = box.getSize(new THREE.Vector3());
    const geo = new THREE.BoxGeometry(Math.max(0.3, size.x), Math.max(0.3, size.y), Math.max(0.3, size.z));
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    box.getCenter(m.position);
    m.userData.hit = hit;
    hits.add(m);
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
    if (item.typeId !== 'fiddle_rug') addHit({ kind: 'piece', typeId: item.typeId, uid: item.uid }, new THREE.Box3().setFromObject(model));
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
      addHit({ kind: 'door', slot: d.slot }, new THREE.Box3().setFromObject(g));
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
  mergeStatic(floor);
  mergeStatic(wall);
  // Pieces on the back wall cast no shadow (it would only fall on the wall itself): no shadow-pass draw calls for them.
  wall.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  // Merged meshes own their geometry (the template buffers left with the originals).
  for (const g of [floor, wall]) g.traverse((o) => o instanceof THREE.Mesh && o.material !== hitMat && !o.userData.dynamic && owned.push(o.geometry));

  return {
    group,
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.hit as HotelHit | undefined) ?? null;
    },
    update(show) {
      wall.visible = show;
    },
    dispose() {
      group.removeFromParent();
      dropFlames(group);
      for (const o of owned) o.dispose();
    },
  };
}
