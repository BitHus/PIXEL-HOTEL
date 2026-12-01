// VOXEL PROTOTYPE glue: which ONE target is highlighted (the pick itself is the shared rule pickTarget, shared/src/realm/target.ts).
import { pickTarget, type RealmBody, type RealmGrid, type RealmTarget, type RealmTool, stillValid } from '@pixel-hotel/shared';

/** A kept target (tapped, or while Action is held) is let go once the avatar walked this far (blocks): the one in front wins again. */
export const KEEP_MOVE = 0.5;

/** The one in front, except that a tapped or held one stays while it is valid and you stand still. */
export class Aim {
  target: RealmTarget | null = null;
  private kept: { x: number; z: number } | null = null;

  /** A tap on something in reach makes it THE target. */
  lock(t: RealmTarget, b: RealmBody): void {
    this.target = t;
    this.kept = { x: b.x, z: b.z };
  }

  clear(): void {
    this.target = null;
    this.kept = null;
  }

  update(g: RealmGrid, b: RealmBody, face: { x: number; z: number }, tool: RealmTool, held: boolean): RealmTarget | null {
    const t = this.target;
    const same = t !== null && (t.kind === 'punch') === (tool === 'fist');
    if (t && same && this.kept && Math.hypot(b.x - this.kept.x, b.z - this.kept.z) < KEEP_MOVE && stillValid(g, b, t)) return t;
    this.target = pickTarget(g, b, face, tool);
    // While Action is held the new pick is kept too (a swinging avatar must not flicker between two blocks).
    this.kept = held && this.target ? { x: b.x, z: b.z } : null;
    return this.target;
  }
}
