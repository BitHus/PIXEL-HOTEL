// LocalGameAPI helpers: OWN WORLDS WITH A LOCK BLOCK (rules shared/src/worlds.ts, the lens shared/src/realm/worldState.ts). `h.state` always
// holds the home land in `realm`; `h.land` is what the realm calls read (the same state while at home, a lensed one in another world) and
// LocalGameAPI.commit / commitSoon / adopt fold a lensed result back. Which world the avatar is in (h.worldId) is session only.
import { changedChunks, gainsSince, lockWorld, nameWorld, placeCellOf, seekWorld, worldCard, worldsView, type Face, type LockResult, type NameResult, type SeekResult, type WorldsView } from '@pixel-hotel/shared';
import { takeLineIn } from './fishLine.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';

const hereOf = (h: LocalGameAPI): number | null => (h.inRealm ? h.worldId : null);

export const worldsApi = {
  /** Out of another world (to no land at all): the home land's body starts on its own spawn again. */
  leaveWorld(h: LocalGameAPI): void {
    if (h.worldId === 0) return;
    if (h.inRealm) takeLineIn(h);
    h.inRealm = false;
    h.worldId = 0;
    h.realmBody = null;
    h.realmGrid = null;
    h.giantHits = null;
  },

  async getWorlds(h: LocalGameAPI): Promise<WorldsView> {
    return structuredClone(worldsView(h.state, hereOf(h), h.worldsOn()));
  },

  async seekWorld(h: LocalGameAPI, offerId: string, replace = false): Promise<SeekResult> {
    if (h.state.run !== null) return { kind: 'refused', problem: 'run' };
    const res = seekWorld(h.state, offerId, replace, h.now(), h.worldsOn());
    if (!res.ok) return { kind: 'refused', problem: res.problem };
    if (h.worldId !== 0 && h.state.worlds.wild?.id === h.worldId) worldsApi.leaveWorld(h);
    h.commit(res.state);
    return { kind: 'found', world: worldCard(h.state, res.world.id, hereOf(h) ?? -1)!, returned: res.returned };
  },

  async lockWorld(h: LocalGameAPI, face: Face): Promise<LockResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const before = h.land;
    const res = lockWorld(before, realmApi.grid(h), face, h.now(), realmApi.body(h), h.worldsOn());
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, placeCellOf(face)) : { kind: 'refused', problem: res.problem };
    const gains = gainsSince(before, res.state);
    h.commit(res.state); // written at once: it cost 3000 gems
    h.realmGridChunks = h.land.realm.chunks;
    return { kind: 'locked', world: worldCard(h.state, res.id, h.worldId)!, cell: res.cell, changed: changedChunks(res.cell), gains };
  },

  async nameWorld(h: LocalGameAPI, id: number, name: string): Promise<NameResult> {
    const res = nameWorld(h.state, id, name, h.worldsOn());
    if (!res.ok) return res;
    h.commit(res.state);
    return { ok: true, world: worldCard(h.state, id, hereOf(h) ?? -1)! };
  },
};
