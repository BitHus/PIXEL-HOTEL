// DC2 SURVEYOR'S TASKS: the two GameAPI calls of LocalGameAPI. The rules are shared realm/surveyor.ts; the grid is the realm cache
// (realmApi.grid). Off (SURVEYOR_ENABLED false and no ?survey=1) = null from both, nothing is read or written.
import { claimSurveyTask, surveyBoard, type MaterialId, type SurveyBoard } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';
import { surveyOn } from './surveyFlag.ts';

export const surveyApi = {
  async getSurveyBoard(h: LocalGameAPI, unlocked: boolean): Promise<SurveyBoard | null> {
    if (!surveyOn()) return null;
    return surveyBoard(h.state, realmApi.grid(h), unlocked);
  },

  async claimSurveyTask(h: LocalGameAPI, id: string, unlocked: boolean): Promise<{ gems: number; gives: Partial<Record<MaterialId, number>> } | null> {
    const r = claimSurveyTask(h.state, realmApi.grid(h), id, h.now(), { on: surveyOn(), unlocked });
    if (!r) return null;
    h.commit(r.state);
    return { gems: r.gems, gives: r.gives };
  },
};
