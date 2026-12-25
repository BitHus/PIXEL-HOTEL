// SQ10 THE GREAT HALL's pieces in the scene (docs/PLAN-SQUARE-POLISH.md SQ10b): every hall-only piece of the scene (hallModels.ts), the
// wall behind the dais (it hides with the cut-away back wall), the crimson runner up the aisle, the feast on the long tables (candelabra,
// mugs, loaves, a roast) and the READY marks (a small gold mark over the steward, the board, the errand post and the herald when they have
// something for you: castleView). Merged lite into one mesh per material (room/mergeStatic.ts); invisible boxes are the tap targets.
// The registered tables and benches are drawn by the room view. No rules here.
import * as THREE from 'three';
import { castleLookup, castleOpensOf, isCastleType, type CastleOpens, type CastleScene, type CastleView } from '@pixel-hotel/shared';
import { dropFlames, mat, reducedMotion, U } from '../kit.ts';
import { YAW } from '../core/facing.ts';
import { bl, brass, bx, cy, glow, instance, iron, mug } from '../models/common.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { itemPose3d } from '../room/itemPose.ts';
import { dressHallMidwinter } from './hallMidwinter3d.ts';
import { HALL_TABLE_TOP, hallModel } from './hallModels.ts';

/** What a tap on a hall piece means (castle3d.ts acts on it). */
/** Small pieces that cast no shadow: the shadow pass stays in the hall's budget (tables, pillars, hearth and dais still cast). */
const QUIET_SHADOW = new Set(['hall_bench', 'hall_board', 'hall_errand_post', 'hall_steward_desk', 'hall_herald_stand', 'hall_lectern', 'hall_armor']);

export interface HallHit {
  typeId: string;
  /** The piece (a bench: you sit on it by its uid). */
  uid: number;
  /** What it opens (null = decor: a line). */
  opens: CastleOpens | null;
}

export interface HallProps {
  readonly group: THREE.Group;
  /** The hall piece under a ray (invisible boxes), or null. */
  pick(ray: THREE.Raycaster): HallHit | null;
  /** The ready marks (from castleView): which of steward / board / errand / herald show one. */
  setReady(v: CastleView): void;
  /** Per frame: the wall dressing hides while the back wall is cut away; the ready marks bob. */
  update(backWallsShow: boolean, t: number): void;
  dispose(): void;
}

const hitMat = new THREE.MeshBasicMaterial({ visible: false });

/** The feast on one long table (4 cells along x): two candelabra, mugs, loaves, a roast on a platter. One template, cloned per table. */
function feast(): THREE.Group {
  return instance('castle:feast', (g) => {
    for (const x of [-1.2, 1.2]) {
      cy(g, 0.09, 0.11, 0.04, brass(), x, 0, 0, 8);
      cy(g, 0.02, 0.02, 0.26, brass(), x, 0.04, 0, 4);
      bx(g, 0.36, 0.03, 0.04, brass(), x, 0.3, 0, 0);
      for (const k of [-0.15, 0.15]) {
        cy(g, 0.03, 0.03, 0.14, 'cream', x + k, 0.33, 0, 4);
        // A glowing tip, not a kit flame: 24 candles on the tables would be 24 draw calls (the hearth and the pillars carry the real fire).
        bx(g, 0.035, 0.07, 0.035, glow('butter', 2), x + k, 0.47, 0, 0);
      }
    }
    // The roast on a platter in the middle, loaves and mugs along both sides.
    cy(g, 0.3, 0.3, 0.03, iron('silver'), 0, 0, 0, 10);
    const roast = bl(g, 0.17, 'rust', 0, 0.12, 0, 1);
    roast.scale.set(1.3, 0.75, 0.9);
    bl(g, 0.05, 'cream', 0.2, 0.15, 0.02, 0);
    for (const [x, z] of [[-0.6, 0.16], [0.65, -0.14]] as const) {
      const loaf = bl(g, 0.11, 'sand', x, 0.06, z, 1);
      loaf.scale.set(1.4, 0.7, 0.9);
    }
    for (const [x, z] of [[-1.65, 0.2], [1.65, -0.18]] as const) mug(g, x, 0, z, 0.8, 'oak', true);
    for (const x of [-0.35, 0.35]) bx(g, 0.22, 0.02, 0.22, 'cream', x, 0, -0.2, 0);
  });
}

/** The crimson runner up the aisle (door to dais), with gold edges. */
function runner(p: THREE.Object3D, x: number, z0: number, z1: number): void {
  const len = z1 - z0;
  bx(p, 1.7, 0.012, len, 'crimson', x, 0.004, z0 + len / 2, 0);
  for (const s of [-1, 1]) bx(p, 0.07, 0.014, len, 'gold', x + s * 0.8, 0.004, z0 + len / 2, 0);
}

/** Builds the hall's pieces under `parent`. `winter` = the Midwinter dressing (MW7, hallMidwinter3d.ts; only while the season look is on). */
export function buildHallProps(parent: THREE.Object3D, scene: CastleScene, winter = false): HallProps {
  const group = new THREE.Group();
  group.name = 'hallProps';
  const floor = new THREE.Group();
  const wall = new THREE.Group();
  const hits = new THREE.Group();
  const marks = new THREE.Group();
  group.add(floor, wall, hits, marks);
  const owned: { dispose(): void }[] = [];
  const addHit = (hit: HallHit, box: THREE.Box3): void => {
    const size = box.getSize(new THREE.Vector3());
    const geo = new THREE.BoxGeometry(Math.max(0.4, size.x), Math.max(0.4, Math.min(size.y, 2.4)), Math.max(0.4, size.z));
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    box.getCenter(m.position);
    m.position.y = Math.min(m.position.y, 1.2);
    m.userData.hit = hit;
    hits.add(m);
  };
  /** Where each opener stands (world units), for its ready mark. */
  const markAt = new Map<CastleOpens, THREE.Vector3>();

  for (const item of scene.items) {
    if (!isCastleType(item.typeId)) continue;
    const type = castleLookup(item.typeId);
    const model = hallModel(item.typeId, type.w, type.d);
    const p = itemPose3d(scene.room, item, type, null);
    model.position.set(p.x, p.y, p.z);
    model.rotation.y = YAW[item.facing];
    floor.add(model);
    if (QUIET_SHADOW.has(item.typeId))
      model.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
    if (item.typeId === 'hall_table') {
      const f = feast();
      f.position.set(p.x, HALL_TABLE_TOP, p.z);
      // The feast casts no shadow (the table's shadow covers it; it keeps the shadow pass in the hall's budget).
      f.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
      floor.add(f);
    }
    if (item.typeId === 'hall_dais') {
      const back = hallModel('hall_dais_wall', type.w, type.d);
      back.position.copy(model.position);
      wall.add(back);
    }
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const opens = castleOpensOf(item.typeId);
    if (item.typeId !== 'hall_pillar' && item.typeId !== 'hall_table') addHit({ typeId: item.typeId, uid: item.uid, opens }, box);
    if (opens && opens !== 'book') markAt.set(opens, new THREE.Vector3(p.x, Math.max(Math.min(box.max.y, 2.4), 2.05) + 0.4, p.z));
  }
  // The runner up the aisle: from the door to the dais step.
  const room = scene.room;
  runner(floor, room.w / U / 2, 2.05, room.h / U);
  // MW7: the Midwinter dressing bakes into the same merge (only its new colours add draw calls).
  if (winter) {
    const dress = new THREE.Group();
    floor.add(dress);
    dressHallMidwinter(dress, wall, scene);
    // Small pieces cast no shadow (the shadow pass stays in the hall's budget, like QUIET_SHADOW).
    dress.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
  }

  // The ready marks: a small gold gem that bobs (one mesh each, drawn only while shown; nothing counts down).
  const markGeo = new THREE.OctahedronGeometry(0.14, 0);
  const markMat = mat('gold', 2.2);
  owned.push(markGeo);
  const markMeshes = new Map<CastleOpens, THREE.Mesh>();
  for (const [k, at] of markAt) {
    const m = new THREE.Mesh(markGeo, markMat);
    m.position.copy(at);
    m.userData.baseY = at.y;
    m.userData.dynamic = true;
    m.castShadow = false;
    m.visible = false;
    m.raycast = () => {};
    marks.add(m);
    markMeshes.set(k, m);
  }

  parent.add(group);
  wall.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  // GH-NEXT lite merge (one-segment rounding; floor pieces cast through one coarse shadow proxy).
  // LEAN (25 Dec, the sheet's fuller models): faces hidden in the solids or never seen from above are left out, in tiles a phone can skip.
  mergeStatic(floor, { lean: true });
  mergeStatic(wall, { lean: true });
  for (const g of [floor, wall]) g.traverse((o) => o instanceof THREE.Mesh && !o.userData.dynamic && owned.push(o.geometry));

  return {
    group,
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.hit as HallHit | undefined) ?? null;
    },
    setReady(v) {
      const on: Record<CastleOpens, boolean> = { quests: v.steward.ready, board: v.board.ready, errand: v.errand.ready, herald: v.herald.ready, book: false };
      for (const [k, m] of markMeshes) m.visible = on[k];
    },
    update(show, t) {
      wall.visible = show;
      const still = reducedMotion();
      for (const m of markMeshes.values()) {
        if (!m.visible) continue;
        m.position.y = (m.userData.baseY as number) + (still ? 0 : Math.sin(t * 2.4) * 0.06);
        m.rotation.y = still ? 0 : t * 1.6;
      }
    },
    dispose() {
      group.removeFromParent();
      dropFlames(group);
      for (const o of owned) o.dispose();
    },
  };
}

