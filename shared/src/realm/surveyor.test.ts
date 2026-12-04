// DC2: the Surveyor's chain on a real new game (gen 1 start land: flat round the door), built with writeRealmCell so state and grid agree.
import { describe, expect, it } from 'vitest';
import { getBlockType } from '../blockTypes.ts';
import { GUIDE_V2_IDS } from '../guideV2.ts';
import type { GameState } from '../gameState.ts';
import { getMaterialType } from '../materials.ts';
import type { Plant } from '../room.ts';
import { GUIDE_V2_TEXT_MAX_WORDS } from '../config.ts';
import type { RealmGrid } from './grid.ts';
import { writeRealmCell } from './place.ts';
import { SURVEY_TASK_IDS } from './surveyChecks.ts';
import {
  claimSurveyTask,
  SURVEY_DATA,
  SURVEY_DIAGRAM_CELLS,
  SURVEY_TASKS,
  SURVEY_UNLOCK_STEP,
  SURVEYOR_ENABLED,
  surveyBoard,
  surveyClaimId,
  surveyCurrent,
  surveyOnOf,
  surveyOneOffs,
  surveyUnlocked,
} from './surveyor.ts';
import { realmKit } from './testKit.ts';

const ON = { on: true, unlocked: true };

/** Builders: each puts one job's build south of the door (inside the flat middle, clear of the pond and shaft plots). */
function kit(): { s: GameState; g: RealmGrid; put: (dx: number, dy: number, dz: number, kind?: string) => void; clear: (dx: number, dy: number, dz: number) => void; plant: (dx: number, dz: number) => void; get: () => GameState } {
  const k = realmKit();
  let s = k.s;
  const cell = (dx: number, dy: number, dz: number) => ({ x: k.sp.x + dx, y: k.sp.y + dy, z: k.sp.z + dz });
  return {
    s,
    g: k.g,
    put: (dx, dy, dz, kind = 'dirt') => {
      s = { ...s, realm: writeRealmCell(s.realm, k.g, cell(dx, dy, dz), kind) };
    },
    clear: (dx, dy, dz) => {
      s = { ...s, realm: writeRealmCell(s.realm, k.g, cell(dx, dy, dz), 'air') };
    },
    plant: (dx, dz) => {
      const c = cell(dx, -1, dz);
      s = { ...s, realm: { ...s.realm, plants: { ...s.realm.plants, [`${c.x},${c.y},${c.z}`]: {} as Plant } } };
    },
    get: () => s,
  };
}
type Kit = ReturnType<typeof kit>;
const BUILD: Record<string, (k: Kit) => void> = {
  floor: (k) => {
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) k.put(-4 + dx, 0, 1 + dz);
  },
  wall: (k) => {
    for (let dx = 0; dx < 3; dx++) for (let h = 0; h < 2; h++) k.put(1 + dx, h, 3);
  },
  stair: (k) => {
    for (let n = 0; n < 3; n++) for (let h = 0; h <= n; h++) k.put(-1 + n, h, 1);
  },
  plants: (k) => {
    for (let dx = 0; dx < 3; dx++) k.plant(1 + dx, 2);
  },
  bridge: (k) => {
    for (let dx = 0; dx < 3; dx++) {
      k.clear(-1 + dx, -1, 4);
      k.clear(-1 + dx, -2, 4);
      k.put(-1 + dx, -1, 4, 'planks');
    }
  },
  lantern: (k) => {
    k.put(3, 0, 1, 'planks');
    k.put(3, 1, 1, 'lantern_block');
  },
};

describe('DC2 surveyor: data', () => {
  it('six jobs in the checker order, calm short texts, small diagrams of known cells, whole gems', () => {
    expect(SURVEY_TASKS.map((t) => t.id)).toEqual([...SURVEY_TASK_IDS]);
    for (const t of SURVEY_TASKS) {
      expect(t.title.split(/\s+/).length, t.id).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
      for (const text of [t.title, t.line, t.where, t.givesLine ?? '']) {
        expect(text.length, t.id).toBeLessThanOrEqual(110);
        expect(/!|hurry|quick|now or|last chance/i.test(text), `${t.id}: calm`).toBe(false);
      }
      expect(Number.isInteger(t.gems) && t.gems >= 0, t.id).toBe(true);
      expect(['top', 'side']).toContain(t.diagram.view);
      expect(t.diagram.rows.length).toBeGreaterThan(0);
      expect(t.diagram.rows.length).toBeLessThanOrEqual(5);
      for (const row of t.diagram.rows) {
        expect(row.length, t.id).toBe(t.diagram.rows[0]!.length);
        expect(row.length).toBeLessThanOrEqual(5);
        for (const ch of row) expect(SURVEY_DIAGRAM_CELLS.includes(ch), `${t.id} '${ch}'`).toBe(true);
      }
      for (const m of Object.keys(t.gives ?? {})) expect(() => getMaterialType(m as never)).not.toThrow();
    }
    for (const text of [SURVEY_DATA.intro, SURVEY_DATA.allDone, SURVEY_DATA.locked]) expect(text.length).toBeGreaterThan(10);
  });
  it('the job before the lantern job hands over the lantern block it needs (a new player has no other way to one)', () => {
    const i = SURVEY_TASKS.findIndex((t) => t.id === 'lantern');
    const before = SURVEY_TASKS.slice(0, i).reduce((n, t) => n + (t.gives?.['lantern_block' as never] ?? 0), 0);
    expect(before).toBeGreaterThanOrEqual(1);
    expect(getBlockType('lantern_block').use).toBe('lantern');
  });
});

describe('DC2 surveyor: flag and unlock', () => {
  it('SURVEYOR_ENABLED is off; ?survey=1 turns it on for a page, ?survey=0 off', () => {
    expect(SURVEYOR_ENABLED).toBe(false);
    expect(surveyOnOf(null)).toBe(false);
    expect(surveyOnOf('1')).toBe(true);
    expect(surveyOnOf('0', true)).toBe(false);
    expect(surveyOnOf('yes')).toBe(false);
    expect(surveyOnOf(null, true)).toBe(true);
  });
  it('unlocks after the land chapter (its last step done or skipped) or when the guide is over', () => {
    expect(GUIDE_V2_IDS).toContain(SURVEY_UNLOCK_STEP);
    expect(surveyUnlocked({ active: true, done: [], skipped: [] })).toBe(false);
    expect(surveyUnlocked({ active: true, done: ['walk', 'land_walk', 'punch'] })).toBe(false);
    expect(surveyUnlocked({ active: true, done: ['harvest_land'] })).toBe(true);
    expect(surveyUnlocked({ active: true, done: [], skipped: ['harvest_land'] })).toBe(true);
    expect(surveyUnlocked({ active: false, done: [] })).toBe(true);
  });
});

describe('DC2 surveyor: the chain', () => {
  it('a new game: job 1 open at 0, the rest wait; locked = every job waits and nothing can be taken', () => {
    const k = kit();
    const b = surveyBoard(k.get(), k.g, true);
    expect(b.rows.map((r) => r.state)).toEqual(['open', 'later', 'later', 'later', 'later', 'later']);
    expect(b).toMatchObject({ doneCount: 0, ready: 0, allDone: false, line: SURVEY_DATA.intro });
    expect(b.rows[0]).toMatchObject({ progress: 0, target: 9, n: 1 });
    BUILD.floor!(k);
    const locked = surveyBoard(k.get(), k.g, false);
    expect(locked.rows.every((r) => r.state === 'later')).toBe(true);
    expect(locked).toMatchObject({ ready: 0, line: SURVEY_DATA.locked, unlocked: false });
    expect(claimSurveyTask(k.get(), k.g, 'floor', 1, { on: true, unlocked: false })).toBeNull();
    expect(claimSurveyTask(k.get(), k.g, 'floor', 1, { on: false, unlocked: true })).toBeNull();
  });
  it('plays all six in order: each is ready only when it stands, pays once, and the next opens', () => {
    const k = kit();
    let s = k.get();
    const gems0 = s.player.wallet.gems;
    let paid = 0;
    SURVEY_TASKS.forEach((t, i) => {
      // Not built yet: open, cannot be taken; a later job cannot be taken out of turn.
      expect(surveyBoard(s, k.g, true).rows[i]!.state, t.id).toBe('open');
      expect(claimSurveyTask(s, k.g, t.id, 10 + i, ON), t.id).toBeNull();
      const later = SURVEY_TASKS[i + 1];
      BUILD[t.id]!(k);
      s = { ...s, realm: k.get().realm };
      if (later) expect(claimSurveyTask(s, k.g, later.id, 10 + i, ON)).toBeNull();
      const b = surveyBoard(s, k.g, true);
      expect(b.rows[i], t.id).toMatchObject({ state: 'ready', progress: b.rows[i]!.target });
      expect(b.ready).toBe(1);
      const r = claimSurveyTask(s, k.g, t.id, 10 + i, ON)!;
      expect(r, t.id).not.toBeNull();
      paid += t.gems;
      expect(r.gems).toBe(t.gems);
      expect(r.state.player.wallet.gems).toBe(gems0 + paid);
      expect(r.state.player.wallet.gold).toBe(s.player.wallet.gold);
      expect(r.state.quests.claimed).toContain(surveyClaimId(t.id));
      const entry = r.state.ledger[r.state.ledger.length - 1]!;
      expect(entry).toMatchObject({ reason: 'quest', note: surveyClaimId(t.id) });
      // Once: the same job again is refused.
      expect(claimSurveyTask(r.state, k.g, t.id, 20 + i, ON)).toBeNull();
      s = r.state;
    });
    expect(surveyCurrent(s)).toBeNull();
    const end = surveyBoard(s, k.g, true);
    expect(end).toMatchObject({ allDone: true, doneCount: 6, ready: 0, line: SURVEY_DATA.allDone });
    expect(s.player.materials['lantern_block' as never]).toBe(1);
    expect(paid).toBe(surveyOneOffs().gems);
  });
  it('a taken job stays done when the build is broken again; an untaken one goes back to open', () => {
    const k = kit();
    BUILD.floor!(k);
    const r = claimSurveyTask(k.get(), k.g, 'floor', 5, ON)!;
    k.clear(-4, 0, 1);
    const s = { ...r.state, realm: k.get().realm };
    expect(surveyBoard(s, k.g, true).rows.map((x) => x.state).slice(0, 2)).toEqual(['done', 'open']);
    BUILD.wall!(k);
    const s2 = { ...s, realm: k.get().realm };
    expect(surveyBoard(s2, k.g, true).rows[1]!.state).toBe('ready');
    k.clear(1, 1, 3);
    const s3 = { ...s, realm: k.get().realm };
    expect(surveyBoard(s3, k.g, true).rows[1]).toMatchObject({ state: 'open', progress: 5 });
    expect(claimSurveyTask(s3, k.g, 'wall', 6, ON)).toBeNull();
  });
  it('survey claims leave the quest board, achievements and skill points alone', () => {
    const k = kit();
    BUILD.floor!(k);
    const r = claimSurveyTask(k.get(), k.g, 'floor', 5, ON)!;
    expect(r.state.quests.claimed.filter((id) => id.startsWith('ach:') || id.startsWith('daily:'))).toEqual([]);
    expect(r.state.player.materials['carnival_ticket' as never] ?? 0).toBe(0);
  });
});
