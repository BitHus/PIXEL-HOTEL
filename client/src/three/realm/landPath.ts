// LOOK 21 DEC point 2: the trampled path on the land. No geometry: two segments (door to the pond, door to the shaft house) go to the ground
// shader (realmChunks.ts pathK). Pure plan + one uniform write. Plots with no size (a plate land has an empty pond and shaft) give no segment.
import { type RealmGrid, type RealmPlot, tavernPlot } from '@pixel-hotel/shared';
import type { CutUniforms } from './realmChunks.ts';

export type PathSeg = readonly [number, number, number, number];

const centre = (p: RealmPlot): { x: number; z: number } => ({ x: p.x0 + p.w / 2, z: p.z0 + p.d / 2 });

/** The path segments of a land in world units: from the doorstep to the pond plot and to the shaft house plot (empty plots give none). */
export function landPathSegs(land: { seed: number; size: number; gen?: number }): PathSeg[] {
  const plots = tavernPlot(land);
  const from = { x: plots.door.x + 0.5, z: plots.door.z + 0.5 };
  const out: PathSeg[] = [];
  for (const p of [plots.pond, plots.shaft]) {
    if (p.w <= 0 || p.d <= 0) continue;
    const c = centre(p);
    out.push([from.x, from.z, c.x, c.z]);
  }
  return out;
}

/** Writes the path uniforms (up to two segments; none = all zero = no path). */
export function setLandPaths(cut: CutUniforms, land: RealmGrid): void {
  const segs = landPathSegs(land);
  const set = (u: { value: { set(x: number, y: number, z: number, w: number): unknown } }, s: PathSeg | undefined): void => {
    if (s) u.value.set(s[0], s[1], s[2], s[3]);
    else u.value.set(0, 0, 0, 0);
  };
  set(cut.uPathA, segs[0]);
  set(cut.uPathB, segs[1]);
}
