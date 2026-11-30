// 3D tavern effects (no rules): a bobbing "ready" gem over a stove or barrel whose batch waits (shared machineStates), a soft glow
// over one that is busy, and gems that pop up where a guest paid (ECON-1: guests pay gems).
import * as THREE from 'three';
import { audio3d } from '../audio/audio3d.ts';
import { machineStates, type MachineState, type Point, type TavernView } from '@pixel-hotel/shared';
import { mat, U } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';

export class TavernFx3d {
  private readonly marks = new Map<number, { mesh: THREE.Mesh; state: MachineState }>();
  private readonly coins: { mesh: THREE.Mesh; age: number }[] = [];
  private readonly gem = new THREE.OctahedronGeometry(0.16, 0);
  private readonly coinGeo = new THREE.OctahedronGeometry(0.09, 0);

  constructor(
    private readonly scene: THREE.Scene,
    private readonly room: RoomView3d,
  ) {}

  private shown = true;

  /** Drops every machine mark (the items moved, or the room changed); setMachines puts them back where the machines stand now. */
  clear(): void {
    for (const m of this.marks.values()) this.scene.remove(m.mesh);
    this.marks.clear();
  }

  /** Off while the player is in another room. */
  setVisible(on: boolean): void {
    this.shown = on;
    if (!on) this.clear();
  }

  /** The look of every machine now (call after a refresh and about once a second). */
  setMachines(view: TavernView, now: number): void {
    if (!this.shown) return;
    const states = machineStates(view, now);
    audio3d.readyMachines(states);
    for (const [uid, m] of this.marks) {
      if (states.get(uid) === m.state) continue;
      this.scene.remove(m.mesh);
      this.marks.delete(uid);
    }
    for (const [uid, state] of states) {
      if (this.marks.has(uid)) continue;
      const top = this.room.topOf(uid);
      if (!top) continue;
      const mesh = new THREE.Mesh(this.gem, state === 'ready' ? mat('butter', 1.6) : mat('orange', 0.6));
      mesh.position.copy(top).setY(top.y + 0.45);
      mesh.userData.baseY = mesh.position.y;
      if (state !== 'ready') mesh.scale.setScalar(0.5);
      this.scene.add(mesh);
      this.marks.set(uid, { mesh, state });
    }
  }

  /** A few cyan gems (the HUD gem colour) pop up at a table spot (world px): what a guest paid. */
  coinsAt(spot: Point): void {
    if (!this.shown) return;
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(this.coinGeo, mat(i % 2 ? 'sky' : 'cyan', 0.9));
      mesh.position.set(spot.x / U + (i - 2) * 0.14, 1.0 + (i % 3) * 0.1, spot.y / U);
      this.scene.add(mesh);
      this.coins.push({ mesh, age: -i * 0.07 });
    }
  }

  update(dt: number, t: number): void {
    for (const { mesh, state } of this.marks.values()) {
      mesh.rotation.y = t * 2;
      mesh.position.y = (mesh.userData.baseY as number) + (state === 'ready' ? Math.sin(t * 4) * 0.1 : 0);
    }
    for (const c of [...this.coins]) {
      c.age += dt;
      c.mesh.visible = c.age > 0;
      if (c.age > 0) {
        c.mesh.position.y += dt * 1.8;
        c.mesh.rotation.y += dt * 9;
      }
      if (c.age > 0.9) {
        this.scene.remove(c.mesh);
        this.coins.splice(this.coins.indexOf(c), 1);
      }
    }
  }
}
