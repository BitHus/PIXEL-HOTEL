// MIDWINTER LIGHTS: a small candle on every tavern table while the season is on (looks only, no rules, no save). A pine centrepiece
// with three candles at the table's centre; the middle one burns, the side ones are lit by serving (feastCandles3d.ts). The flame is an emissive bead: NO point light is added, so the indoor
// light rig (core/stage.ts) is untouched. Rebuilt only when the tables move; hidden outside the tavern and when the season is off.
import * as THREE from 'three';
import { footprintRect, type FurnitureItem } from '@pixel-hotel/shared';
import { U, mat } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import type { RoomView3d } from '../room/roomView.ts';

/** Table pieces that get a candle (guest tables; not prep tables, the bar or the cask / barrel tables, which carry work). */
export const CANDLE_TABLES: ReadonlySet<string> = new Set(['table', 'long_table', 'trestle_table', 'round_table', 'hunters_table', 'feast_table', 'honey_table']);

const flameMat = new THREE.MeshStandardMaterial({ color: 0xffd479, emissive: 0xffb23a, emissiveIntensity: 2.2, roughness: 0.4 });

/** FEAST (23 Dec, feastCandles3d.ts): the two side candles stand this far from the middle across the table's short side, clear of every plate. */
export const SIDE_OUT = 0.24;
/** The foot of a side candle's flame above the table top. */
export const SIDE_FLAME_Y = 0.24;

/** The centrepiece, long side along local z: a pine garland with berries, a tall candle in a brass cup (it burns) and two short ones beside it. */
function candle(): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.1, 0.08, 0.055, 8), mat('gold'), 0, 0.027, 0);
  add(new THREE.CylinderGeometry(0.058, 0.066, 0.25, 8), mat('cream'), 0, 0.175, 0);
  add(new THREE.SphereGeometry(0.055, 7, 6), flameMat, 0, 0.36, 0).scale.set(0.8, 1.5, 0.8);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.075, 0.06, 0.045, 8), mat('gold'), 0, 0.022, s * SIDE_OUT);
    add(new THREE.CylinderGeometry(0.048, 0.056, 0.16, 8), mat('cream'), 0, 0.125, s * SIDE_OUT);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 4), mat('ink'), 0, 0.22, s * SIDE_OUT);
  }
  // Pine tufts between and round the candles: flat, crossing leaves, darker below.
  const leaf = new THREE.SphereGeometry(0.08, 6, 4);
  for (const [x, z, turn, tone] of [
    [0.07, 0.12, 0.5, 'green'], [-0.07, 0.12, -0.5, 'forest'], [0.07, -0.12, -0.5, 'forest'], [-0.07, -0.12, 0.5, 'green'],
    [0.06, 0.31, 0.8, 'forest'], [-0.06, 0.31, -0.8, 'green'], [0.06, -0.31, -0.8, 'green'], [-0.06, -0.31, 0.8, 'forest'],
  ] as const) {
    const m = add(leaf, mat(tone), x, 0.035, z);
    m.scale.set(0.6, 0.5, 1.2);
    m.rotation.y = turn;
  }
  for (const [x, z] of [[0.105, 0.05], [-0.105, -0.06], [0.09, -0.2], [-0.095, 0.19]] as const) add(new THREE.SphereGeometry(0.032, 6, 4), mat('crimson'), x, 0.08, z);
  mergeStatic(g, { house: true }); // DRAW1 22 Dec: six calls a candle -> one
  return g;
}

/** The candle tables among a room's items. A table that carries something in its middle (a vase, a lamp) has no room for the centrepiece. */
export function candleTables(items: readonly FurnitureItem[]): FurnitureItem[] {
  const carries = new Set(items.map((i) => i.onItemUid));
  return items.filter((i) => CANDLE_TABLES.has(i.typeId) && !carries.has(i.uid));
}

export class TableCandles3d {
  private readonly group = new THREE.Group();
  private key = '';
  private on = false;
  /** The tables that carry a centrepiece now. */
  tables: readonly FurnitureItem[] = [];
  private readonly at = new Map<number, { pos: THREE.Vector3; yaw: number }>();

  constructor(
    scene: THREE.Scene,
    private readonly room: RoomView3d,
  ) {
    this.group.name = 'midwinter-table-candles';
    scene.add(this.group);
  }

  /** The season is on (candles may show). */
  setSeason(on: boolean): void {
    this.on = on;
    if (!on) this.clear();
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
  }

  /** The foot of a table's centrepiece (world units). */
  spot(uid: number): THREE.Vector3 | null {
    return this.at.get(uid)?.pos ?? null;
  }

  /** The foot of side candle k's flame (0 or 1). */
  sideSpot(uid: number, k: number): THREE.Vector3 | null {
    const a = this.at.get(uid);
    if (!a) return null;
    const out = k === 0 ? -SIDE_OUT : SIDE_OUT;
    return new THREE.Vector3(a.pos.x + Math.sin(a.yaw) * out, a.pos.y + SIDE_FLAME_Y, a.pos.z + Math.cos(a.yaw) * out);
  }

  private clear(): void {
    this.group.clear();
    this.at.clear();
    this.tables = [];
    this.key = '';
  }

  /** Rebuilds when the set of tables or their spots changed. */
  sync(): void {
    if (!this.on) return;
    const tables = candleTables(this.room.items);
    const key = JSON.stringify(tables.map((t) => [t.uid, t.x, t.y, t.facing]));
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    this.at.clear();
    this.tables = tables;
    for (const t of tables) {
      const c = this.room.centreOf(t.uid);
      if (!c) continue;
      const m = candle();
      m.position.set(c.x / U, SURFACE_Y[t.typeId] ?? 0.82, c.y / U);
      // Across the table's short side: the plates lie to the left and right of that line (livingTables3d.ts servedPose).
      const r = footprintRect(t);
      m.rotation.y = r.w >= r.h ? 0 : Math.PI / 2;
      this.at.set(t.uid, { pos: m.position.clone(), yaw: m.rotation.y });
      m.traverse((o) => ((o as THREE.Mesh).raycast = () => {}));
      this.group.add(m);
    }
  }
}
