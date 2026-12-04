// DC2 SURVEYOR'S TASKS: the chain is a ONE-OFF (once per save), never a faucet. These gates hold its numbers inside the bars the other
// one-offs already keep (quests.json dailyGemsMax per reward, half a mixed new hour like the realm one-offs, the level 12 pile-up gate).
import { describe, expect, it } from 'vitest';
import { mixedGemsPerHour } from './balance.ts';
import { incomeToLevel12, oneOffSinks } from './balanceFaucets.ts';
import { getMaterialType } from './materials.ts';
import { QUEST_DATA } from './questBoard.ts';
import { claimSurveyTask, SURVEY_TASKS, surveyOneOffs } from './realm/surveyor.ts';
import { realmKit } from './realm/testKit.ts';
import type { MaterialId } from './types.ts';

describe('DC2 surveyor rewards are small one-offs', () => {
  const o = surveyOneOffs();
  const itemValue = Object.entries(o.items).reduce((v, [id, n]) => v + (n ?? 0) * getMaterialType(id as MaterialId).baseValue, 0);
  it('no gold; each job pays at most one daily quest; the cheapest achievement (20) is never beaten by one job', () => {
    expect(o.gold).toBe(0);
    expect(o.perTaskMax).toBeLessThanOrEqual(QUEST_DATA.dailyGemsMax);
    expect(o.perTaskMax).toBeLessThanOrEqual(Math.min(...QUEST_DATA.achievements.map((a) => a.gems)));
  });
  it('the whole chain (gems + the handed-over items at base value) stays under half of a mixed new hour, and under one full day of dailies', () => {
    expect(o.gems + itemValue).toBeLessThanOrEqual(mixedGemsPerHour('new') / 2);
    expect(o.gems).toBeLessThanOrEqual(QUEST_DATA.dailyCount * QUEST_DATA.dailyGemsMax);
  });
  it('the level 12 pile-up gate still holds with the whole chain added', () => {
    expect(incomeToLevel12() + o.gems).toBeLessThanOrEqual(oneOffSinks().total);
  });
  it('the only items handed over are plain blocks (no seed that multiplies, nothing worth more than a rare block), one of each at most', () => {
    for (const [id, n] of Object.entries(o.items)) {
      expect(n, id).toBe(1);
      expect(id.endsWith('_seed'), id).toBe(false);
      expect(getMaterialType(id as MaterialId).baseValue, id).toBeLessThanOrEqual(12);
    }
  });
  it('played: nothing can be taken on an untouched land, with the flag on or off (no build = no gems)', () => {
    const k = realmKit();
    for (const t of SURVEY_TASKS) {
      expect(claimSurveyTask(k.s, k.g, t.id, 1, { on: true, unlocked: true })).toBeNull();
      expect(claimSurveyTask(k.s, k.g, t.id, 1, { on: false, unlocked: true })).toBeNull();
    }
  });
});
