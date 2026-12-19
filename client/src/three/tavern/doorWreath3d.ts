// BIG-TAV-3 SEASON WREATH (artist 19 Dec, owner 18 Dec: "a wreath on the door would be nice for the event"): a pine wreath with cream
// berries and a crimson bow, hung on a crimson ribbon from a nail on the tavern's front door (room/shell/outerDoor.ts DOOR_WREATH), only while
// the season look is on (api.getSeason, the same check as the garland and the table candles; ?season=midwinter). Look only: no rule, no save,
// no item. It hangs in the front wall's group, so it lowers with that wall; while the wall is down (the camera on the street side) it hides
// instead of lying squashed on the sill. ONE merged palette mesh (one draw call, about 300 triangles, no shadow), under the season layer's
// budget (docs/ART-TAVERN-STYLE.md 6: 2 calls, 3,000 triangles a room). The square's door has the same wreath in its bake (townHouses3d.ts).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { box } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { DOOR_WREATH } from '../room/shell/outerDoor.ts';
import type { World } from '../world.ts';

/** The front wall counts as standing (the wreath shows) above this share of its height (world.ts cutaway: lowered = 0.12). */
export const WREATH_WALL_UP = 0.7;

/** Pure: the wreath shows while the season is on, the tavern is shown and its front wall stands. */
export function wreathShown(season: boolean, shown: boolean, wallScaleY: number): boolean {
  return season && shown && wallScaleY > WREATH_WALL_UP;
}

/** A pine wreath standing upright, facing local +z, centre (0, y, z): pine sprigs round a ring, berries, a bow at the bottom, the ribbon up. */
export function wreathParts(p: THREE.Object3D, y: number, z: number, r: number, nailY: number): void {
  const pine: readonly PaletteName[] = ['pine', 'forest'];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = box(p, r * 0.62, r * 0.4, 0.07, pine[i % 2]!, Math.cos(a) * r, y + Math.sin(a) * r - r * 0.2, z, 0);
    m.rotation.z = a + Math.PI / 2 + (i % 2 ? 0.25 : -0.2);
  }
  // An inner ring of sprigs, a little in front, so the wreath is fat (not a thin hoop).
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const m = box(p, r * 0.5, r * 0.3, 0.05, 'forest', Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78 - r * 0.15, z + 0.03, 0);
    m.rotation.z = a + Math.PI / 2;
  }
  // Cream berries in three little clusters.
  for (const a of [0.5, 2.3, 3.9]) {
    for (const [dx, dy] of [[0, 0], [0.05, -0.03]] as const) box(p, 0.045, 0.045, 0.045, 'cream', Math.cos(a) * r + dx, y + Math.sin(a) * r + dy - 0.02, z + 0.06, 0);
  }
  // The crimson bow at the bottom: two loops, the knot, two tails.
  const by = y - r - 0.03;
  for (const k of [-1, 1]) box(p, 0.13, 0.09, 0.03, 'crimson', k * 0.075, by - 0.045, z + 0.07, 0).rotation.z = k * 0.35;
  box(p, 0.06, 0.06, 0.04, 'crimson', 0, by - 0.03, z + 0.085, 0);
  for (const k of [-1, 1]) box(p, 0.04, 0.16, 0.025, 'crimson', k * 0.04, by - 0.19, z + 0.07, 0).rotation.z = k * 0.22;
  // The ribbon from the top of the wreath up to an iron nail in the door's head.
  const top = y + r + 0.02;
  box(p, 0.045, nailY - top, 0.015, 'crimson', 0, top, z - 0.045, 0);
  box(p, 0.045, 0.045, 0.03, 'dusk', 0, nailY - 0.02, z - 0.04, 0);
}

export class DoorWreath3d {
  private on = false;
  private shown = true;
  private wreath: THREE.Group | null = null;
  private door: World['frontDoor'] | null = null;

  /** world() = the room view's current world (it is rebuilt when the room or its shell plan changes). */
  constructor(private readonly world: () => World | null) {}

  /** The season is on (the wreath may show). */
  setSeason(on: boolean): void {
    this.on = on;
    if (!on) this.detach();
  }

  setVisible(on: boolean): void {
    this.shown = on;
  }

  /** Each frame: hang the wreath on the current world's front door (a rebuilt world has a new door), show it while the wall stands. */
  update(): void {
    if (!this.on) return;
    const door = this.world()?.frontDoor ?? null;
    if (door !== this.door) {
      this.detach();
      this.door = door;
      if (door) this.wreath = this.build(door);
    }
    if (this.wreath && this.door) this.wreath.visible = wreathShown(this.on, this.shown, this.door.group.scale.y);
  }

  private build(door: NonNullable<World['frontDoor']>): THREE.Group {
    const g = new THREE.Group();
    g.name = 'door-wreath';
    g.position.set(door.x, 0, door.z);
    g.rotation.y = Math.PI; // as the door: local +z into the room
    const W = DOOR_WREATH;
    wreathParts(g, W.y, W.out, W.r, W.nailY);
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    mergeStatic(g, { palette: true });
    g.traverse((o) => {
      o.castShadow = false;
      o.raycast = () => {};
    });
    door.group.add(g);
    return g;
  }

  private detach(): void {
    if (!this.wreath) return;
    this.wreath.removeFromParent();
    this.wreath.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.wreath = null;
    this.door = null;
  }
}
