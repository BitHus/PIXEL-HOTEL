// LW9 (docs/PLAN-LIVELY-WORLDS-4DEC.md): what the client's road life reads of a gen 2 island, straight from the seed's world (world2):
// the path map (1 path, 2 porch cobble), the door, the claim, the home plots and the sites. Read-only data, no rule. The plan that uses
// it is client/src/three/realm/roadFolkPlan.ts.
import { world2 } from './gen2/world.ts';
import type { RealmPlot } from './plots.ts';

export interface RealmRoadWorld {
  /** The island's footprint in columns. */
  w: number;
  d: number;
  /** Per column (z * w + x): 0 none, 1 path, 2 cobble (the porch). */
  path: Uint8Array;
  door: { x: number; z: number };
  claim: RealmPlot;
  tavern: RealmPlot;
  pond: RealmPlot;
  field: RealmPlot;
  shaft: RealmPlot;
  sites: readonly { kind: string; plot: RealmPlot; door: { x: number; z: number } }[];
}

/** The road data of a gen 2 seed (cached with its world). */
export function realmRoadWorld(seed: number): RealmRoadWorld {
  const w = world2(seed);
  return { w: w.w, d: w.d, path: w.path, door: w.door, claim: w.claim, tavern: w.tavern, pond: w.pond, field: w.field, shaft: w.shaft, sites: w.sites };
}
