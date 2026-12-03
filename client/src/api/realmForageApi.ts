// LocalGameAPI helpers: G6 WILD PATCHES (shared/src/realm/forage.ts). Kept apart from realmApi.ts (the WG4/WG1 way); the body and
// walkCloser come from realmApi. A pick pays items only (ledger 'pickup'), never gems or gold; the spot rests FORAGE_REGROW_MS.

import {
  feetCell,
  forageSpotAt,
  forageView,
  gainsSince,
  inRealmReach,
  pickForage,
  realmReachBonus,
  type ForageView,
  type RealmCell,
  type RealmForageResult,
} from '@pixel-hotel/shared';
import { realmApi } from './realmApi.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

export const realmForageApi = {
  async getRealmForage(h: LocalGameAPI): Promise<ForageView[]> {
    return h.inRealm ? forageView(h.state, h.now()) : [];
  },

  async realmForage(h: LocalGameAPI, cell: RealmCell): Promise<RealmForageResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const spot = forageSpotAt(h.state.realm.gen, h.state.realm.seed, cell);
    if (!spot) return { kind: 'refused', problem: 'no_plant' };
    const now = h.now();
    const host = { x: spot.x, y: spot.y, z: spot.z };
    if (!inRealmReach(feetCell(realmApi.body(h)), host, realmReachBonus(h.state.player))) {
      const w = realmApi.walkCloser(h, host);
      return w.kind === 'walk' ? { kind: 'walk', path: w.path } : { kind: 'refused', problem: 'reach' };
    }
    const res = pickForage(h.state, spot, now);
    if (!res.ok) return res.problem === 'unripe' ? { kind: 'wait', spot, leftMs: res.leftMs ?? 0 } : { kind: 'refused', problem: res.problem === 'bag' ? 'empty' : 'no_plant' };
    const gains = gainsSince(h.state, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'picked', spot, name: res.name, item: res.item, qty: res.qty, gains };
  },
};
