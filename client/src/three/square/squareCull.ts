// SQ3 BUDGET ROOM (docs/PLAN-SQUARE-POLISH.md): a TIGHT BOX CULL for the castle square's static meshes. The renderer culls by bounding
// SPHERE; the town's parts are long strips (backdrop sides, house blocks, the nine town parts), so their spheres reach far past their
// real shape and a phone's narrow window kept drawing ~10k triangles it never shows. Each frame (frameLoop3d -> World.cull) every
// registered object is hidden when its world BOX misses the camera's frustum. A shadow caster's box first grows toward where its
// shadow falls (squareLod.ts shadowReach), so a house just off screen still throws its shadow into view; a hidden caster also skips
// the sun's shadow pass (a second saving). Only objects nothing else shows or hides are registered. No rules here.
import * as THREE from 'three';
import { shadowReach } from './squareLod.ts';

interface Entry {
  obj: THREE.Object3D;
  shadow: boolean;
  box: THREE.Box3 | null;
}

export class BoxCull {
  private readonly list: Entry[] = [];

  /** Registers a static object (its box is measured at the first apply, once it stands in the scene). `shadow`: it casts a sun shadow. */
  add(obj: THREE.Object3D, shadow = (obj as THREE.Mesh).castShadow === true): void {
    this.list.push({ obj, shadow, box: null });
  }

  remove(obj: THREE.Object3D): void {
    const i = this.list.findIndex((e) => e.obj === obj);
    if (i >= 0) this.list.splice(i, 1);
  }

  get size(): number {
    return this.list.length;
  }

  /** Shows what the frustum (padded box) can see, hides the rest. */
  apply(f: THREE.Frustum): void {
    for (const e of this.list) {
      if (!e.box) e.box = boxOf(e.obj, e.shadow);
      e.obj.visible = e.box === null || f.intersectsBox(e.box);
    }
  }

  /** Everything visible again (leaving the square, tests). */
  reset(): void {
    for (const e of this.list) e.obj.visible = true;
  }
}

/** The world box of a static object, grown toward its shadow when it casts one (null = nothing to measure: never hidden). */
export function boxOf(obj: THREE.Object3D, shadow: boolean): THREE.Box3 | null {
  obj.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(obj);
  if (b.isEmpty()) return null;
  if (shadow) {
    const r = shadowReach(b.max.y);
    b.max.x += r.x;
    b.min.z -= r.z;
  }
  return b;
}

/** The cull of the square that is open now (squareWorld3d makes it; the stalls register into it). */
let current: BoxCull | null = null;
export const townCull = (): BoxCull | null => current;
export function setTownCull(c: BoxCull | null): void {
  current = c;
}
