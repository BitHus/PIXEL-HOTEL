// DC2 SURVEYOR'S TASKS: the one-time CHAIN of six land jobs (data shared/data/surveyor.json, checkers realm/surveyChecks.ts).
// - Jobs come one at a time, in the data's order: the first job not yet taken is OPEN, the ones after it wait ('later').
// - A job is READY while what it asks for STANDS on the own land (derived from the realm every time, nothing counted); taking the reward
//   writes 'survey:<id>' into GameState.quests.claimed (the quest board's own paid list: NO new save field, no SAVE bump). A taken job
//   stays done for good, also when the player breaks the build again.
// - The reward is small one-time gems (+ the lantern block the last job needs) through applyChange reason 'quest', note 'survey:<id>'.
//   No carnival tickets (the carnival gate counts quest ROWS; the Surveyor is not on the board).
// - Behind SURVEYOR_ENABLED (false) / `?survey=1` (surveyOnOf). `unlocked` = the guide's "Your land" chapter is behind the player: the
//   guide state lives on the device, so the client passes it in (surveyUnlocked).
import data from '../../data/surveyor.json';
import { SURVEYOR_ENABLED } from '../config/surveyor.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import type { MaterialId } from '../types.ts';
import { grantXp } from '../xp.ts';
import type { RealmGrid } from './grid.ts';
import { SURVEY_TASK_IDS, surveyCheck, surveyScan, type SurveyTaskId } from './surveyChecks.ts';

export * from '../config/surveyor.ts';

/** A tiny picture of the job: rows top to bottom. '#' placed block, 'g' ground, '.' air, 'p' plant, 'L' lantern block, '~' gap / water. */
export interface SurveyDiagram {
  view: 'top' | 'side';
  rows: string[];
}
export const SURVEY_DIAGRAM_CELLS = '#g.pL~';

export interface SurveyTaskDef {
  id: SurveyTaskId;
  title: string;
  line: string;
  where: string;
  diagram: SurveyDiagram;
  gems: number;
  /** Bag items handed over with the reward. */
  gives?: Partial<Record<MaterialId, number>>;
  givesLine?: string;
}

interface SurveyData {
  name: string;
  intro: string;
  allDone: string;
  locked: string;
  tasks: SurveyTaskDef[];
}
export const SURVEY_DATA = data as unknown as SurveyData;
export const SURVEY_TASKS: readonly SurveyTaskDef[] = SURVEY_DATA.tasks;
if (SURVEY_TASKS.length !== SURVEY_TASK_IDS.length || SURVEY_TASKS.some((t, i) => t.id !== SURVEY_TASK_IDS[i])) throw new Error('surveyor.json: tasks must be the six checker ids in order');

/** The flag of ONE page (the pure pattern of carnivalOnOf): `?survey=1` on, `?survey=0` off, anything else the config value. */
export function surveyOnOf(query: string | null, flag: boolean = SURVEYOR_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

/** The guide step that ends the "Your land" chapter (guideV2.json). */
export const SURVEY_UNLOCK_STEP = 'harvest_land';
/** Unlocked when the land chapter's last step is done or skipped, or the guide is over (finished / closed: `active` false). */
export function surveyUnlocked(guide: { active: boolean; done: readonly string[]; skipped?: readonly string[] }): boolean {
  return !guide.active || guide.done.includes(SURVEY_UNLOCK_STEP) || (guide.skipped ?? []).includes(SURVEY_UNLOCK_STEP);
}

export const surveyClaimId = (id: string): string => `survey:${id}`;
const taken = (state: Pick<GameState, 'quests'>, id: string): boolean => (state.quests?.claimed ?? []).includes(surveyClaimId(id));

/** done = reward taken; ready = it stands, take the reward; open = the job to do now; later = waits for the jobs before it. */
export type SurveyRowState = 'done' | 'ready' | 'open' | 'later';
export interface SurveyRow {
  id: SurveyTaskId;
  /** 1..6. */
  n: number;
  title: string;
  line: string;
  where: string;
  diagram: SurveyDiagram;
  gems: number;
  gives: Partial<Record<MaterialId, number>>;
  givesLine: string | null;
  state: SurveyRowState;
  /** Only meaningful for the open / ready job (0 for later jobs, target for done ones). */
  progress: number;
  target: number;
}
export interface SurveyBoard {
  name: string;
  /** The line on top: the intro, the locked line, or the closing line. */
  line: string;
  unlocked: boolean;
  rows: SurveyRow[];
  doneCount: number;
  /** 1 when a reward waits (the Quests dot), else 0. */
  ready: number;
  allDone: boolean;
}

/** The job to do now (the first not taken), or null when all six are taken. */
export function surveyCurrent(state: Pick<GameState, 'quests'>): SurveyTaskDef | null {
  return SURVEY_TASKS.find((t) => !taken(state, t.id)) ?? null;
}

/**
 * The Surveyor's card. Only the CURRENT job is checked against the realm (one scan); locked = nothing is checked, every job waits.
 * Pure: the state and its decoded grid go in.
 */
export function surveyBoard(state: Pick<GameState, 'quests' | 'realm'>, g: RealmGrid, unlocked: boolean): SurveyBoard {
  const current = unlocked ? surveyCurrent(state) : null;
  const check = current ? surveyCheck(current.id, state.realm, g, surveyScan(g)) : null;
  const rows = SURVEY_TASKS.map((t, i): SurveyRow => {
    const done = taken(state, t.id);
    const mine = current?.id === t.id && check !== null;
    const target = mine ? check.target : 1;
    return {
      id: t.id,
      n: i + 1,
      title: t.title,
      line: t.id === 'bridge' && g.gen === 2 ? t.line + ' For an extra challenge, bridge a stream dug from a pond.' : t.line,
      where: t.where,
      diagram: t.diagram,
      gems: t.gems,
      gives: t.gives ?? {},
      givesLine: t.givesLine ?? null,
      state: done ? 'done' : mine ? (check.done ? 'ready' : 'open') : 'later',
      progress: done ? target : mine ? check.progress : 0,
      target,
    };
  });
  const doneCount = rows.filter((r) => r.state === 'done').length;
  const allDone = doneCount === rows.length;
  return {
    name: SURVEY_DATA.name,
    line: allDone ? SURVEY_DATA.allDone : unlocked ? SURVEY_DATA.intro : SURVEY_DATA.locked,
    unlocked,
    rows,
    doneCount,
    ready: rows.some((r) => r.state === 'ready') ? 1 : 0,
    allDone,
  };
}

export interface SurveyClaim {
  state: GameState;
  gems: number;
  gives: Partial<Record<MaterialId, number>>;
}

/**
 * Takes the reward of the CURRENT job while it stands (ledger 'quest', note 'survey:<id>'; xp like every quest reward). Null when the
 * Surveyor is off or locked, the id is not the current job (taken already, or a later one), or the build does not stand.
 */
export function claimSurveyTask(state: GameState, g: RealmGrid, id: string, at: number, opts: { on: boolean; unlocked: boolean }): SurveyClaim | null {
  if (!opts.on || !opts.unlocked) return null;
  const task = surveyCurrent(state);
  if (!task || task.id !== id) return null;
  if (!surveyCheck(task.id, state.realm, g).done) return null;
  const gives = task.gives ?? {};
  const paid = applyChange(state, { reason: 'quest', gems: task.gems, ...(Object.keys(gives).length > 0 ? { materials: gives } : {}), note: surveyClaimId(id) }, at);
  if (!paid) return null;
  const next = grantXp({ ...paid, quests: { ...paid.quests, claimed: [...(paid.quests?.claimed ?? []), surveyClaimId(id)] } }, { t: 'claim' }, at);
  return { state: next, gems: task.gems, gives };
}

/** Balance: everything the whole chain pays, once per save (balanceRealm.test.ts holds it). */
export function surveyOneOffs(): { gems: number; gold: number; items: Partial<Record<MaterialId, number>>; perTaskMax: number } {
  const items: Partial<Record<MaterialId, number>> = {};
  for (const t of SURVEY_TASKS) for (const [m, n] of Object.entries(t.gives ?? {})) items[m as MaterialId] = (items[m as MaterialId] ?? 0) + (n ?? 0);
  return { gems: SURVEY_TASKS.reduce((s, t) => s + t.gems, 0), gold: 0, items, perTaskMax: Math.max(...SURVEY_TASKS.map((t) => t.gems)) };
}
