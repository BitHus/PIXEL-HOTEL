// LocalGameAPI helpers: LW3 DAILY WILD FINDS (shared/src/realm/dailyFinds.ts). The realmForageApi pattern: the body and walkCloser come
// from realmApi. Off (empty / refused 'outside') unless DAILY_FINDS_ENABLED or ?life=1 (lifeFlags.ts). A find pays items as realm drops
// (+ every Nth a decor piece), never gems or gold.

import {
  claimDailyFind,
  dailyFindAt,
  dailyFindsView,
  feetCell,
  gainsSince,
  inRealmReach,
  realmReachBonus,
  type DailyFindView,
  type RealmCell,
  type RealmFindResult,
} from '@pixel-hotel/shared';
import { lifeFlags } from './lifeFlags.ts';
import { realmApi } from './realmApi.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

export const realmFindsApi = {
  async getRealmFinds(h: LocalGameAPI): Promise<DailyFindView[]> {
    return h.inRealm && lifeFlags().finds ? dailyFindsView(h.state, h.now()) : [];
  },

  async realmDailyFind(h: LocalGameAPI, cell: RealmCell): Promise<RealmFindResult> {
    if (!h.inRealm || !lifeFlags().finds) return { kind: 'refused', problem: 'outside' };
    const now = h.now();
    const spot = dailyFindAt(h.state, now, cell);
    if (!spot) return { kind: 'refused', problem: 'no_plant' };
    const host = { x: spot.x, y: spot.y, z: spot.z };
    if (!inRealmReach(feetCell(realmApi.body(h)), host, realmReachBonus(h.state.player))) {
      const w = realmApi.walkCloser(h, host);
      return w.kind === 'walk' ? { kind: 'walk', path: w.path } : { kind: 'refused', problem: 'reach' };
    }
    const res = claimDailyFind(h.state, spot.id, now);
    if (!res.ok) return { kind: 'refused', problem: 'no_plant' };
    const gains = gainsSince(h.state, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'found', spot: res.spot, name: res.name, items: res.items, decor: res.decor, gains };
  },
};
