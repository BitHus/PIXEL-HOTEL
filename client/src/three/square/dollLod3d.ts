// SQ3 BUDGET ROOM: a doll's near / far switch on the castle square. Far (squareLod.ts farNext, with its band) = the doll's skinned mesh
// hides and its far figure (people/farFigure3d.ts, 6 boxes) shows in its place, as a child of the doll's root, so it walks, turns and
// stands where the doll does; the contact shadow stays. Used for sellers, townsfolk and (later) other players. No rules here.
import type * as THREE from 'three';
import type { Character } from '../character.ts';
import { farFigure } from '../people/farFigure3d.ts';
import { farNext, groundDist } from './squareLod.ts';

export class DollLod {
  far = false;
  private fig: THREE.Mesh | null = null;

  constructor(private readonly c: Character) {}

  /** Near or far by your ground point (cells). */
  set(me: { x: number; z: number }): void {
    const p = this.c.root.position;
    const f = farNext(this.far, groundDist(me, { x: p.x, z: p.z }));
    if (f === this.far) return;
    this.far = f;
    if (f && !this.fig) {
      this.fig = farFigure(this.c.look);
      this.c.root.add(this.fig);
    }
    for (const o of this.c.root.children) if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.visible = !f;
    if (this.fig) this.fig.visible = f;
  }
}
