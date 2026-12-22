// MIDWINTER LIGHTS: a small candle on every tavern table while the season is on (looks only, no rules, no save). One cream stub in a brass cup
// with a glowing flame and a sprig of pine, standing at the table's centre. The flame is an emissive bead: NO point light is added, so the indoor
// light rig (core/stage.ts) is untouched. Rebuilt only when the tables move; hidden outside the tavern and when the season is off.
import * as THREE from 'three';
import { U, mat } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import type { RoomView3d } from '../room/roomView.ts';

/** Table pieces that get a candle (guest tables; not prep tables, the bar or the cask / barrel tables, which carry work). */
export const CANDLE_TABLES: ReadonlySet<string> = new Set(['table', 'long_table', 'trestle_table', 'round_table', 'hunters_table', 'feast_table', 'honey_table']);

const flameMat = new THREE.MeshStandardMaterial({ color: 0xffd479, emissive: 0xffb23a, emissiveIntensity: 2.2, roughness: 0.4 });

function candle(): THREE.Group {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.04, 8), mat('gold'));
  cup.position.y = 0.02;
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 8), mat('cream'));
  wax.position.y = 0.11;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), flameMat);
  flame.scale.set(0.8, 1.4, 0.8);
  flame.position.y = 0.22;
  g.add(cup, wax, flame);
  for (const a of [-0.8, 0.8]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat('forest'));
    leaf.scale.set(1.2, 0.5, 0.8);
    leaf.position.set(Math.sin(a) * 0.09, 0.045, 0.05);
    leaf.rotation.z = -a * 0.6;
    g.add(leaf);
  }
  const berry = new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 4), mat('crimson'));
  berry.position.set(0.02, 0.06, 0.1);
  g.add(berry);
  mergeStatic(g, { house: true }); // DRAW1 22 Dec: six calls a candle -> one
  return g;
}

export class TableCandles3d {
  private readonly group = new THREE.Group();
  private key = '';
  private on = false;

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

  private clear(): void {
    this.group.clear();
    this.key = '';
  }

  /** Rebuilds when the set of tables or their spots changed. */
  sync(): void {
    if (!this.on) return;
    const tables = this.room.items.filter((i) => CANDLE_TABLES.has(i.typeId));
    const key = JSON.stringify(tables.map((t) => [t.uid, t.x, t.y, t.facing]));
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    for (const t of tables) {
      const c = this.room.centreOf(t.uid);
      if (!c) continue;
      const m = candle();
      m.position.set(c.x / U, SURFACE_Y[t.typeId] ?? 0.82, c.y / U);
      m.traverse((o) => ((o as THREE.Mesh).raycast = () => {}));
      this.group.add(m);
    }
  }
}
