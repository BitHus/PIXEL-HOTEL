// LOOK 21 DEC point 2: the trampled path on the land. No geometry: two segments (door to the pond, on a new land also door to the well) go to the ground
// shader (realmChunks.ts pathK). Pure plan + one uniform write. A plot with no size (a plate land has an empty pond) gives no segment.
// The mine and the crypt left the land on 30 Dec (owner): the path that led there now goes to the well.
import { type RealmGrid, type RealmPlot, tavernPlot, world2 } from '@pixel-hotel/shared';
import type { CutUniforms } from './realmChunks.ts';

export type PathSeg = readonly [number, number, number, number];

const centre = (p: RealmPlot): { x: number; z: number } => ({ x: p.x0 + p.w / 2, z: p.z0 + p.d / 2 });

/** The path segments of a land in world units: from the doorstep to the pond plot (an empty plot gives none) and, gen 2, to the well. */
export function landPathSegs(land: { seed: number; size: number; gen?: number }): PathSeg[] {
  const plots = tavernPlot(land);
  const from = { x: plots.door.x + 0.5, z: plots.door.z + 0.5 };
  if (plots.pond.w <= 0 || plots.pond.d <= 0) return [];
  const c = centre(plots.pond);
  const well = land.gen === 2 ? world2(land.seed).sites.find((s) => s.kind === 'well') : undefined;
  const pond: PathSeg = [from.x, from.z, c.x, c.z];
  return well ? [pond, [from.x, from.z, well.door.x + 0.5, well.door.z + 0.5]] : [pond];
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
