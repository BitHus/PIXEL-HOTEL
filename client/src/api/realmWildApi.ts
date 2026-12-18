// LocalGameAPI helpers: BIG-LAND-4 WILD FINDS (shared/src/realm/wildFinds.ts). The realmFindsApi pattern: the grid, the body and walkCloser
// come from realmApi. Always on for gen 2 lands (no flag: they are part of the land). A find pays items as realm drops, never gems or gold.

import {
  feetCell,
  gainsSince,
  inRealmReach,
  mushroomRing,
  realmReachBonus,
  takeWildFind,
  wildFindAt,
  wildFindsView,
  type RealmCell,
  type RealmWildResult,
  type RealmWildView,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';

export const realmWildApi = {
  async getRealmWild(h: LocalGameAPI): Promise<RealmWildView> {
    if (!h.inRealm || h.state.realm.gen !== 2) return { finds: [], ring: null };
    return { finds: wildFindsView(h.state, realmApi.grid(h), h.now()), ring: mushroomRing(2, h.state.realm.seed) };
  },

  async realmWildFind(h: LocalGameAPI, cell: RealmCell): Promise<RealmWildResult> {
    if (!h.inRealm || h.state.realm.gen !== 2) return { kind: 'refused', problem: 'outside' };
    const now = h.now();
    const g = realmApi.grid(h);
    const spot = wildFindAt(h.state, g, now, cell);
    if (!spot) return { kind: 'refused', problem: 'no_plant' };
    const host = { x: spot.x, y: spot.y, z: spot.z };
    if (!inRealmReach(feetCell(realmApi.body(h)), host, realmReachBonus(h.state.player))) {
      const w = realmApi.walkCloser(h, host);
      return w.kind === 'walk' ? { kind: 'walk', path: w.path } : { kind: 'refused', problem: 'reach' };
    }
    const res = takeWildFind(h.state, g, spot.id, now, h.rng);
    if (!res.ok) return { kind: 'refused', problem: 'no_plant' };
    const gains = gainsSince(h.state, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'taken', spot: res.spot, name: res.name, items: res.items, gains };
  },
};
