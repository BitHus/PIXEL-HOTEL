// DC2 SURVEYOR'S TASKS through the GameAPI: inert while the page flag is off; on = the board reads the saved realm, a job that stands pays once.
import { afterEach, describe, expect, it } from 'vitest';
import { createNewPlayer, decodeRealm, findSpawn, newRealm, saveKey, SURVEY_TASKS, surveyClaimId, toSaveText, writeRealmCell, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';
import { setSurveyOnForTest, surveyOn } from './surveyFlag.ts';

/** A new game on a gen 1 land with a 3 x 3 floor of placed dirt south-west of the door (or none). */
function saved(floor: boolean): GameState {
  const base = { ...createNewPlayer(undefined, 0), playerCreated: true };
  let s: GameState = { ...base, realm: newRealm(base.realm.seed, undefined, 1) };
  if (!floor) return s;
  const g = decodeRealm(s.realm);
  const sp = findSpawn(g);
  for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) s = { ...s, realm: writeRealmCell(s.realm, g, { x: sp.x - 4 + dx, y: sp.y, z: sp.z + 1 + dz }, 'dirt') };
  return s;
}
const open = (state: GameState) => LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, 0) }), () => 1000, () => 0.5).api;

afterEach(() => setSurveyOnForTest(null));

describe('GameAPI surveyor', () => {
  it('flag off (the shipped default): no board, no claim, nothing changes', async () => {
    expect(surveyOn()).toBe(false);
    const api = open(saved(true));
    const before = await api.getPlayer();
    expect(await api.getSurveyBoard(true)).toBeNull();
    expect(await api.claimSurveyTask('floor', true)).toBeNull();
    expect((await api.getPlayer()).wallet).toEqual(before.wallet);
  });

  it('on: the floor that stands in the save is ready, pays its gems once, and the wall opens', async () => {
    setSurveyOnForTest(true);
    const api = open(saved(true));
    const gems = (await api.getPlayer()).wallet.gems;
    const b = (await api.getSurveyBoard(true))!;
    expect(b.rows.map((r) => r.state)).toEqual(['ready', 'later', 'later', 'later', 'later', 'later']);
    expect(await api.claimSurveyTask('floor', false)).toBeNull(); // locked: the land chapter is not behind the player
    expect(await api.claimSurveyTask('wall', true)).toBeNull(); // not its turn
    expect(await api.claimSurveyTask('floor', true)).toEqual({ gems: SURVEY_TASKS[0]!.gems, gives: {} });
    expect((await api.getPlayer()).wallet.gems).toBe(gems + SURVEY_TASKS[0]!.gems);
    expect(await api.claimSurveyTask('floor', true)).toBeNull();
    expect((await api.getSurveyBoard(true))!.rows.map((r) => r.state).slice(0, 2)).toEqual(['done', 'open']);
    expect(api.state.quests.claimed).toContain(surveyClaimId('floor'));
  });

  it('on, nothing built: job 1 is open at 0 and cannot be taken; locked shows every job waiting', async () => {
    setSurveyOnForTest(true);
    const api = open(saved(false));
    expect((await api.getSurveyBoard(true))!.rows[0]).toMatchObject({ state: 'open', progress: 0, target: 9 });
    expect(await api.claimSurveyTask('floor', true)).toBeNull();
    expect((await api.getSurveyBoard(false))!.rows.every((r) => r.state === 'later')).toBe(true);
  });
});
