// LocalGameAPI helpers: C6 the singer and the named visitors (notable, botanist, house critic). One area per file (R1 split).

import {
  SONG_ENABLED,
  endSongs,
  hushSong,
  joinSong,
  kitchenZone,
  maybeStartSong,
  refreshNotable,
  tavernSeats,
  visitorsView,
  type GameState,
  type TavernClientEvent,
  type VisitorsView,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const visitorsApi = {
  /**
   * The tavern clock's song step (called by update() after the guests stepped): songs that are over end, then (at most once per SONG_CHECK_MS,
   * only while the player is in the tavern) a guest who is eating may start one. Returns the new state and the events for the client.
   */
  stepSongs(h: LocalGameAPI, s: GameState, at: number): { state: GameState; events: TavernClientEvent[] } {
    const events: TavernClientEvent[] = [];
    const ended = endSongs(s, at);
    for (const id of ended.ended) events.push({ t: 'song', guestId: id, phase: 'end' });
    let state = ended.state;
    if (SONG_ENABLED) {
      const r = maybeStartSong(state, at, h.rng, h.tavernWorld(state).playerHere);
      state = r.state;
      if (r.singer !== null) events.push({ t: 'song', guestId: r.singer, phase: 'start' });
    }
    return { state, events };
  },

  async getVisitors(h: LocalGameAPI): Promise<VisitorsView> {
    const t = refreshNotable(h.state.tavern, h.state.player.seen, h.now(), h.state.player);
    if (t !== h.state.tavern) h.commit({ ...h.state, tavern: t });
    return structuredClone(visitorsView(h.state, h.now()));
  },

  async joinSong(h: LocalGameAPI, guestId: number): Promise<{ renown: number; tip: number; mates: number[] } | null> {
    const w = h.tavernWorld(h.state);
    const r = joinSong(h.state, guestId, h.now(), tavernSeats(w.items, w.room.id, kitchenZone(w.room)));
    if ('refused' in r) return null;
    h.commit(r.state);
    h.emitTavern({ t: 'song', guestId, phase: 'joined' });
    return { renown: r.renown, tip: r.tip, mates: r.mates };
  },

  async hushSong(h: LocalGameAPI, guestId: number): Promise<{ calmed: number[] } | null> {
    const r = hushSong(h.state, guestId, h.now());
    if ('refused' in r) return null;
    h.commit(r.state);
    h.emitTavern({ t: 'song', guestId, phase: 'hushed' });
    return { calmed: r.calmed };
  },
};
