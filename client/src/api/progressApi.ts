// LocalGameAPI helpers: book, hints and gains. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import {
  capGuideGrant,
  completeQuest,
  GEMS_GAIN_ID,
  mergeGains,
  gainsSince,
  DUNGEON_HINT,
  HINTS,
  MINE_HINT,
  MINE_UNLOCK_LEVEL,
  claimBookReward,
  claimLevelGifts,
  claimTrophy,
  pickLevelGift,
  trophyList,
  SHOWPIECES,
  type TrophyClaim,
  type TrophyRow,
  claimQuest,
  carnivalTickets,
  achievementsClaimed,
  buySkill,
  respecSkills,
  skillsView,
  unlearnSkill,
  type SkillsView,
  dayInfo,
  questBoard,
  tutorialBrewSupplies,
  tutorialCookSupplies,
  applyChange,
  isMaterialId,
  type QuestBoard,
  openBook,
  chooseTreasure,
  type BookClaim,
  type GainList,
  type BookTab,
  type GameState,
  dailyPoolOf,
  dailyQuestIdOf,
  isStarterDay,
  type DayInfo,
  landJobWhere,
  unlocked,
  stageView,
} from '@pixel-hotel/shared';
import { lifeFlags } from './lifeFlags.ts';
import { NOT_TAKEN_NOTICE } from './safeLoad.ts';
import { stagingOn } from './stageFlag.ts';
import { trophiesOn, trophyFlags } from './trophyFlag.ts';

/** Trophies are on for this page AND (staged discovery) open for this save: a new staged save waits for its ladder step. */
function trophiesShown(h: LocalGameAPI): boolean {
  return trophiesOn() && unlocked(h.state, stagingOn()).includes('trophies');
}
import type { LocalGameAPI } from './localGameAPI.ts';

/** LW2: the daily pool of this page (land jobs only with the flag or ?life=1, and only on the gen 2 island). LF8: a save's first days use the starter pool. */
// AD7 #2: a staged save passes what it shows (stageView open), so a daily or event quest of a place not open yet is swapped.
const poolOf = (h: LocalGameAPI, day: DayInfo) => {
  const v = stageView(h.state, stagingOn());
  return { ...dailyPoolOf(h.state, lifeFlags()), starter: isStarterDay(h.state, day), ...(v.staged ? { open: v.open } : {}) };
};

export const progressApi = {
  async bookOpened(h: LocalGameAPI): Promise<void> {
    h.commit(openBook(h.state, h.now()));
  },

  /** RB11: the treasure on the player card (shared treasure.ts chooseTreasure); false = refused (not a treasure, or not held). */
  async setTreasure(h: LocalGameAPI, id: string | null): Promise<boolean> {
    const next = chooseTreasure(h.state, id);
    if (!next) return false;
    if (next !== h.state) h.commit(next);
    return true;
  },

  async claimBookReward(h: LocalGameAPI, tab: BookTab, percent: number): Promise<BookClaim | null> {
    const next = claimBookReward(h.state, tab, percent, h.now(), h.rng);
    if (!next) return null;
    const gems = next.player.wallet.gems - h.state.player.wallet.gems;
    h.commit(next);
    return { gems, gains: gems > 0 ? [{ itemId: GEMS_GAIN_ID, count: gems, rank: 'common' }] : [] };
  },

  // TP1 TROPHIES: read-only rows; nothing is granted on read (a full set shows READY, the player takes it).
  async getTrophies(h: LocalGameAPI): Promise<TrophyRow[]> {
    return trophiesShown(h) ? trophyList(h.state, trophyFlags()) : [];
  },

  async claimTrophy(h: LocalGameAPI, id: string): Promise<TrophyClaim | null> {
    if (!trophiesShown(h)) return null;
    const next = claimTrophy(h.state, id, h.now(), trophyFlags());
    if (!next) return null;
    const added = next.items.find((i) => !h.state.items.some((o) => o.uid === i.uid))?.typeId ?? SHOWPIECES.find((x) => x.id === id)?.prize; // a pet is no furniture
    if (!h.commitPaid(next, NOT_TAKEN_NOTICE)) return { ok: false, problem: 'not_saved' }; // not on the device = not taken: it stays ready
    return added ? { ok: true, typeId: added } : null;
  },

  // SK-1: opening the panel (getSkills) starts a new undo list: ranks bought since then come back for free (h.skillUndo, one entry per rank).
  async getSkills(h: LocalGameAPI): Promise<SkillsView> {
    h.skillUndo = [];
    return progressApi.skillsNow(h);
  },

  skillsNow(h: LocalGameAPI): SkillsView {
    return skillsView(h.state.player, { achieved: achievementsClaimed(h.state), claimed: h.state.quests.claimed, undo: h.skillUndo });
  },

  async buySkill(h: LocalGameAPI, id: string): Promise<SkillsView | null> {
    const next = buySkill(h.state, id);
    if (!next) return null;
    h.commit(next);
    h.skillUndo = [...h.skillUndo, id];
    return progressApi.skillsNow(h);
  },

  async unlearnSkill(h: LocalGameAPI, id: string): Promise<SkillsView | null> {
    const undo = h.skillUndo.includes(id);
    const next = unlearnSkill(h.state, id, h.now(), undo);
    if (!next) return null;
    h.commit(next);
    if (undo) {
      const i = h.skillUndo.lastIndexOf(id);
      h.skillUndo = [...h.skillUndo.slice(0, i), ...h.skillUndo.slice(i + 1)];
    }
    return progressApi.skillsNow(h);
  },

  async respecSkills(h: LocalGameAPI): Promise<SkillsView | null> {
    const next = respecSkills(h.state, h.now());
    if (!next) return null;
    h.commit(next);
    h.skillUndo = [];
    return progressApi.skillsNow(h);
  },

  // LEVEL GIFTS
  async claimLevelGifts(h: LocalGameAPI): Promise<GainList | null> {
    const next = claimLevelGifts(h.state, h.now());
    return next && h.commitGains(next);
  },

  async pickLevelGift(h: LocalGameAPI, level: number, id: string): Promise<GainList | null> {
    const next = pickLevelGift(h.state, level, id, h.now());
    return next && h.commitGains(next);
  },

  async getQuestBoard(h: LocalGameAPI, tzOffsetMin: number): Promise<QuestBoard> {
    const day = dayInfo(h.now(), tzOffsetMin);
    const board = questBoard(h.state, day, poolOf(h, day));
    // LW2: a land job's card names the direction of the nearest place to do it.
    const daily = board.daily.map((r) => {
      const id = dailyQuestIdOf(r.claimId);
      const where = id?.startsWith('d_land_') ? landJobWhere(h.state, id, h.now()) : null;
      return where ? { ...r, where } : r;
    });
    return { ...board, daily };
  },

  async claimQuest(h: LocalGameAPI, claimId: string, tzOffsetMin: number): Promise<{ gems: number; tickets?: number } | null> {
    // L14b: with the carnival on for this page, the claim also adds its carnival tickets (same ledger entry, reason 'quest').
    const day = dayInfo(h.now(), tzOffsetMin);
    const next = claimQuest(h.state, claimId, day, h.now(), poolOf(h, day), h.carnivalOn);
    if (!next) return null;
    const gems = next.player.wallet.gems - h.state.player.wallet.gems;
    const tickets = carnivalTickets(next) - carnivalTickets(h.state);
    h.commit(next);
    return tickets > 0 ? { gems, tickets } : { gems };
  },

  /** The tutorial's stove step: when the bag has nothing to cook, gives 2 turnips (reason 'start'). True = given. */
  async ensureTutorialCookSupplies(h: LocalGameAPI): Promise<boolean> {
    const next = tutorialCookSupplies(h.state, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  /** I2: the guide's brew step: one root ale brew's crops when nothing can be brewed, once per save (reason 'start'). True = given. */
  async ensureTutorialBrewSupplies(h: LocalGameAPI): Promise<boolean> {
    const next = tutorialBrewSupplies(h.state, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  /** GUIDE V2: a tutorial gem gift and/or starter seeds, ledger reason 'guide'. Unknown material ids are dropped. */
  async grantGuide(h: LocalGameAPI, gems: number, materials: Record<string, number> = {}): Promise<GainList | null> {
    // GUIDE GRANT CAP (18 Dec): never more than the largest real guide reward (shared/src/guideGrantCap.ts).
    const capped = capGuideGrant(gems, Object.fromEntries(Object.entries(materials).filter(([id, n]) => isMaterialId(id) && n > 0)));
    const mats = capped.materials;
    if (capped.gems <= 0 && Object.keys(mats).length === 0) return null;
    const next = applyChange(h.state, { reason: 'guide', gems: capped.gems, materials: mats, note: 'guide v2' }, h.now());
    if (!next) return null;
    const gains = gainsSince(h.state, next);
    h.commit(next);
    return gains;
  },

  async currentHint(h: LocalGameAPI): Promise<string | null> {
    const i = h.state.hintsDone;
    // The dungeon hint only shows while no run is going.
    // The mine hint (step 9c) waits until the mine opens.
    if (i === MINE_HINT && h.state.player.level < MINE_UNLOCK_LEVEL) return null;
    if (i === DUNGEON_HINT) return !h.state.run ? (HINTS[i] ?? null) : null;
    return HINTS[i] ?? null;
  },

  /** Marks hint `index` done when it is the one showing (hints go one at a time). */
  hintDone(h: LocalGameAPI, state: GameState, index: number): GameState {
    const next = completeQuest(state, index, h.now(), h.rng);
    // The quest's gems are handed to the client by takeGains (the call that finished the quest has its own result).
    if (next !== state) h.pendingGains = mergeGains(h.pendingGains, gainsSince(state, next));
    return next;
  },

  async takeGains(h: LocalGameAPI): Promise<GainList> {
    const out = h.pendingGains;
    h.pendingGains = [];
    return out;
  },
};
