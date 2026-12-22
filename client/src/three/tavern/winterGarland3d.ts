// MIDWINTER GARLAND (FIXLIST tester 3 Dec evening #5): a pine garland with warm bulbs swagged along the tavern's BACK wall, only while the
// season look is on (api.getSeason, ?season=midwinter). Looks only: no rules, no save, no point lights (the bulbs are emissive), two
// instanced meshes = two draw calls for the whole room (phone budget). When the camera turns so the back wall lowers (world.ts cutaway),
// the garland hides with it instead of floating in the air.
import * as THREE from 'three';
import { BUILD_CELL, kitchenRoomRect, rectInsideFloor, type Room } from '@pixel-hotel/shared';
import { hex, mat } from '../kit.ts';
import { innDoorCells } from '../room/doorCells.ts';
import { backBarBays } from '../room/shell/backBar.ts';
import { shellOn } from '../room/shell/shellFlags.ts';
import { overlaps, SHELL_DEPTH, type YieldBox } from '../room/shell/shellKit.ts';
import { shellPlan, type ShellPlan } from '../world.ts';

/** Pine beads per wall cell and the swag shape (world units; the wall top is 2.3, its trim starts at 2.18). */
const BEADS = 8;
const TOP_Y = 2.1;
const SAG = 0.22;
/** In front of the wall's inner face (z = row) and its trim (to +0.06). */
const OFF_Z = 0.12;
// The furthest rotated pine tip reaches 0.075 * 1.25. Leave a small gap at the cabinet front.
const CABINET_Z = SHELL_DEPTH + 0.11;
/** world.ts cutaway lowers a wall when (normal . camera dir) > 0.18; the back wall's normal is (0, -1). */
const LOWER_DOT = 0.18;

/**
 * The back-wall cells that carry a swag: floor cells with no floor above them, minus the Inn door cells and (shell on) the kitchen cooking
 * hearth's three columns: TAVERN SLICE 5 MIDWINTER CHECK (18 Dec): the swag ran through the hearth's brick hood there and its pine tips
 * vanished into the hood's side; now it ends at the chimney breast on each side. `hearth` = the columns the world really built the hearth in
 * (it gives way to wall items and the stove: the world's shellKey); absent = the plan for the bare room. Pure.
 */
export function garlandCells(room: Room, hearth?: readonly number[], boxes: readonly YieldBox[] = []) {
  const on = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL });
  const doors = innDoorCells(room);
  const kitchen = kitchenRoomRect(room);
  const fire = !kitchen || !shellOn() ? [] : (hearth ?? shellPlan(room).kitchen?.hearth ?? []);
  for (const c of fire) doors.add(`${c},${kitchen!.y / BUILD_CELL}`);
  const bays = shellOn() ? backBarBays(room) : [];
  const out: { c: number; r: number; cabinet: boolean }[] = [];
  const cols = Math.ceil(room.w / BUILD_CELL);
  const rows = Math.ceil(room.h / BUILD_CELL);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!on(c, r) || on(c, r - 1) || doors.has(`${c},${r}`)) continue;
    const cabinet = bays.some(bay => bay.z === r && Math.abs(c + 0.5 - bay.x) <= (bay.wide ? 0.5 : 0));
    // Keep a complete loop or none. Include the pine tips, hanging bulbs and the bend up to a cabinet.
    const span = {
      minX: c - 0.08, maxX: c + 1.08, minY: cabinet ? 1.98 : TOP_Y - SAG - 0.12, maxY: cabinet ? 2.3 : TOP_Y + 0.1,
      minZ: r + OFF_Z - 0.1, maxZ: r + (cabinet ? CABINET_Z : OFF_Z) + 0.1,
    };
    if (!boxes.some(b => overlaps(b, span))) out.push({ c, r, cabinet });
  }
  return out;
}

/** True while the back wall stands (the garland may show) for a camera at yaw `yaw` (offset = sin yaw, cos yaw). */
export function backWallUp(yaw: number): boolean {
  return -Math.cos(yaw) <= LOWER_DOT;
}

const BULB_COLORS = [hex('butter'), hex('crimson')];

export class WinterGarland3d {
  private readonly group = new THREE.Group();
  private key = '';
  private boxes?: readonly YieldBox[];
  private runs = '';
  private on = false;
  private shown = true;

  /** hearth (TAVERN SLICE 5): the kitchen hearth's columns as the world built them (from the room view's World.shellKey). */
  constructor(scene: THREE.Scene, private readonly room: () => Room, private readonly hearth?: () => readonly number[] | undefined) {
    this.group.name = 'midwinter-garland';
    scene.add(this.group);
  }

  /** The season is on (the garland may show). */
  setSeason(on: boolean): void {
    this.on = on;
    if (!on) this.clear();
  }

  setVisible(on: boolean): void {
    this.shown = on;
    this.group.visible = on;
  }

  /** Each frame: hide with the lowered back wall. */
  update(cameraYaw: number): void {
    this.group.visible = this.shown && backWallUp(cameraYaw);
  }

  private clear(): void {
    for (const child of this.group.children) {
      const mesh = child as THREE.InstancedMesh;
      mesh.dispose();
      mesh.geometry.dispose();
      if (mesh.material instanceof THREE.MeshBasicMaterial) mesh.material.dispose();
    }
    this.boxes = undefined;
    this.runs = '';
    this.group.clear();
    this.key = '';
  }

  /** The room replaces its bounds on edits. Rebuild only when the visible loops change. */
  sync(boxes?: readonly YieldBox[]): void {
    if (!this.on) return;
    const room = this.room();
    if (room.kind !== 'shop') return this.clear();
    const hearth = this.hearth?.();
    const key = `${room.id}:${room.shape}:${room.level}:${room.w}x${room.h}:${!!room.backRooms}:${room.planV ?? 0}:${!!room.annexAbove}:${hearth?.join() ?? ''}`;
    if (key === this.key && this.boxes === boxes) return;
    const run = garlandCells(room, hearth, boxes);
    const signature = run.map(({ c, r, cabinet }) => `${c},${r},${+cabinet}`).join(';');
    const changed = this.runs !== signature;
    if (changed) this.clear();
    this.key = key;
    this.boxes = boxes;
    this.runs = signature;
    if (!changed || !run.length) return;
    // At a shared edge only, curve the strand forward through the gap beside the cabinet.
    // Never bridge an open doorway. Keep the two original instanced draws.
    const bends = run.filter(({ c, r, cabinet }, i) => {
      const prev = run[i - 1];
      return prev && prev.r === r && prev.c + 1 === c && prev.cabinet !== cabinet;
    });
    const beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 0), mat('pine'), run.length * BEADS + bends.length * 2);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // unlit: each bulb glows in its own instance colour
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), bulbMat, run.length * 2);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    let b = 0;
    let k = 0;
    for (const { c, r, cabinet } of run) {
      const z = r + (cabinet ? CABINET_Z : OFF_Z);
      const top = cabinet ? 2.2 : TOP_Y;
      const sag = cabinet ? 0.10 : SAG;
      for (let i = 0; i < BEADS; i++) {
        const t = (i + 0.5) / BEADS;
        q.setFromEuler(e.set(i * 1.3, i * 0.7, 0));
        m4.compose(v.set(c + t, top - Math.sin(Math.PI * t) * sag, z), q, s.set(1.4, 0.9, 0.9));
        beads.setMatrixAt(b++, m4);
      }
      // 21 Dec look round (point 8): fewer lights, butter and a red berry in turn, hung near the strand (it was two gold / crimson / butter).
      for (const t of [0.3, 0.7]) {
        m4.compose(v.set(c + t, top - Math.sin(Math.PI * t) * sag - 0.04, z + 0.03), q.identity(), s.setScalar(0.85));
        bulbs.setMatrixAt(k, m4);
        bulbs.setColorAt(k, col.set(BULB_COLORS[k % 2]!));
        k++;
      }
    }
    for (const { c, r } of bends) {
      for (const t of [1 / 3, 2 / 3]) {
        m4.compose(v.set(c, TOP_Y + 0.12 * t - 0.04, r + OFF_Z + t * (CABINET_Z - OFF_Z)), q.identity(), s.set(1, 1, 1.25));
        beads.setMatrixAt(b++, m4);
      }
    }
    for (const im of [beads, bulbs]) {
      im.castShadow = false;
      im.raycast = () => {};
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
    }
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  }
}

/** The kitchen hearth's columns from a world's shellKey (shellPlanKey JSON), or undefined without one. */
export function hearthFromKey(key: string | undefined): number[] | undefined {
  if (!key) return undefined;
  try {
    return (JSON.parse(key) as ShellPlan).kitchen?.hearth ?? [];
  } catch {
    return undefined;
  }
}
