// LocalGameAPI helpers: L2c THE CARNIVAL (shared/src/carnivalGames.ts). One area per file. Everything is refused while the page's
// carnival flag is off (h.carnivalOn: config CARNIVAL_ENABLED or ?carnival=1). The round in play is kept in memory only (h.carnivalPlay):
// no save field. The score comes from the client's minigame; once the server owns items it must run or check the round itself.
import {
  carnivalView, drawCarnivalPrize, finishCarnivalGame, gainsSince, startCarnivalGame,
  type CarnivalGameId, type CarnivalPrize, type CarnivalProblem, type CarnivalView, type GainList,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const carnivalApi = {
  async getCarnival(h: LocalGameAPI, tzOffsetMin: number): Promise<CarnivalView> {
    return structuredClone(carnivalView(h.state, h.now(), tzOffsetMin, h.carnivalOn));
  },

  async startCarnivalGame(h: LocalGameAPI, boothId: string): Promise<{ ok: true; game: CarnivalGameId } | { ok: false; problem: CarnivalProblem }> {
    const r = startCarnivalGame(h.state, boothId, h.now(), h.carnivalPlay, h.carnivalOn);
    if (!r.ok) return r;
    h.carnivalPlay = r.play;
    h.commit(r.state);
    return { ok: true, game: r.play.game };
  },

  async finishCarnivalGame(h: LocalGameAPI, game: CarnivalGameId, score: number): Promise<{ won: boolean; counted: boolean; gains: GainList }> {
    const r = finishCarnivalGame(h.state, h.carnivalPlay, game, score, h.now());
    if (!r.counted) return { won: false, counted: false, gains: [] };
    h.carnivalPlay = null;
    const gains = gainsSince(h.state, r.state);
    if (r.state !== h.state) h.commit(r.state);
    return { won: r.won, counted: true, gains };
  },

  async drawCarnivalPrize(h: LocalGameAPI): Promise<{ ok: true; prize: CarnivalPrize; spare: boolean; gains: GainList } | { ok: false; problem: 'off' | 'closed' | 'token' }> {
    const r = drawCarnivalPrize(h.state, h.rng, h.now(), h.carnivalOn);
    if (!r.ok) return r;
    const gains = gainsSince(h.state, r.state);
    h.commit(r.state);
    return { ok: true, prize: { ...r.prize }, spare: r.spare, gains };
  },
};
