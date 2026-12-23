// DC2 SURVEYOR'S TASKS: the two GameAPI calls of LocalGameAPI. The rules are shared realm/surveyor.ts; the grid is the realm cache
// (realmApi.grid). Off (SURVEYOR_ENABLED false and no ?survey=1) = null from both, nothing is read or written.
import { claimSurveyTask, decodeRealm, surveyBoard, type MaterialId, type RealmGrid, type SurveyBoard } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';
import { surveyOn } from './surveyFlag.ts';

/** The surveyor looks at the HOME land, wherever the player stands (OWN WORLDS). */
const homeGrid = (h: LocalGameAPI): RealmGrid => (h.worldId === 0 ? realmApi.grid(h) : decodeRealm(h.state.realm));

export const surveyApi = {
  async getSurveyBoard(h: LocalGameAPI, unlocked: boolean): Promise<SurveyBoard | null> {
    if (!surveyOn()) return null;
    return surveyBoard(h.state, homeGrid(h), unlocked);
  },

  async claimSurveyTask(h: LocalGameAPI, id: string, unlocked: boolean): Promise<{ gems: number; gives: Partial<Record<MaterialId, number>> } | null> {
    const r = claimSurveyTask(h.state, homeGrid(h), id, h.now(), { on: surveyOn(), unlocked });
    if (!r) return null;
    h.commit(r.state);
    return { gems: r.gems, gives: r.gives };
  },
};
