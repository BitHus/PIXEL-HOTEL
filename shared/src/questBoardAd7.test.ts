// AD7 (docs/AUDIT-OUTDATED-10DEC.md items 1, 2, 4, 7, 9): the 3D board without the old hint rows, dailies and events that follow staged
// discovery, the renamed winter quest event, yesterday's finished dailies kept one more day, and the claw token pouch that says when it is full.
import { describe, expect, it } from 'vitest';
import { applyChange } from './ledger.ts';
import { foldLedger } from './ledgerFold.ts';
import { createNewPlayer } from './newPlayer.ts';
import { QUEST_DATA, activeEvent, claimQuest, dailyQuests, dailySlots, dayInfo, questBoard, questOpen, withoutHintRows, type QuestDef } from './questBoard.ts';
import { STAGE_IDS, type StageId } from './staging.ts';
import { CLAW_TOKEN_CAP, CLAW_TOKENS_NIGHT, HINTS, midwinterWindow } from './config.ts';
import { clawPouchFullText, clawTokensLostBy, clawTokensOver } from './claw.ts';
import { endNight, nightCard } from './tavernNight.ts';
import type { GameState } from './gameState.ts';
import { UPDATE_LETTERS, checkLetters } from './updateLetter.ts';

const keys = (n: number, from = Date.UTC(2026, 0, 1)): string[] => Array.from({ length: n }, (_, i) => new Date(from + i * 86_400_000).toISOString().slice(0, 10));
const day = dayInfo(Date.UTC(2026, 10, 17, 12), 0);

/** Does the quest's work `n` times inside [at, ...). */
function doQuest(s: GameState, q: QuestDef, at: number): GameState {
  let st = s;
  for (let i = 0; i < q.target; i++) {
    st = applyChange(st, { reason: q.reasons[0] as never, gems: q.reasons[0] === 'tavern' ? 1 : 0, materials: q.measure === 'made' ? { wood: 1 } : { wood: -0 }, note: q.note ?? '' }, at + i)!;
  }
  return st;
}

describe('AD7 #1: the old first-run hint rows leave the 3D board', () => {
  it('withoutHintRows drops only the first_* rows (never claimable), the ready count stays', () => {
    const s = { ...createNewPlayer(undefined, 0), hintsDone: 3 };
    const board = questBoard(s, day);
    expect(board.achievements.filter((r) => r.claimId.startsWith('first_'))).toHaveLength(HINTS.length);
    const b3 = withoutHintRows(board);
    expect(b3.achievements.some((r) => r.claimId.startsWith('first_'))).toBe(false);
    expect(b3.achievements).toHaveLength(QUEST_DATA.achievements.length);
    expect(b3.ready).toBe(board.ready);
  });
});

describe('AD7 #2: dailies and events follow staged discovery', () => {
  const find = (id: string): QuestDef => [...QUEST_DATA.daily, ...QUEST_DATA.starter, ...QUEST_DATA.events.flatMap((e) => e.quests)].find((q) => q.id === id)!;
  it('a quest needs its place: crypt, mine, workshop, park or land; tavern goals are always open', () => {
    expect(questOpen(find('d_run'), [])).toBe(false);
    expect(questOpen(find('d_run'), ['crypt'])).toBe(true);
    expect(questOpen(find('d_mine'), ['land'])).toBe(false);
    expect(questOpen(find('d_craft'), ['workshop'])).toBe(true);
    expect(questOpen(find('d_chop3'), [])).toBe(false);
    expect(questOpen(find('d_chop3'), ['land'])).toBe(true); // land trees count too
    expect(questOpen(find('d_fish2'), ['lake'])).toBe(true);
    expect(questOpen(find('d_plant4'), [])).toBe(false);
    expect(questOpen(find('s_break5'), ['land'])).toBe(true);
    for (const id of ['d_serve6', 'd_serve12', 'd_brew', 'd_cook', 'd_cook3', 's_buy']) expect(questOpen(find(id), [])).toBe(true);
  });
  it('a staged save with nothing open gets only doable quests, always dailyCount of them (also on starter days)', () => {
    for (const k of keys(200)) {
      for (const starter of [false, true]) {
        for (const level of [1, 3]) {
          const picks = dailyQuests(k, level, { open: [], starter });
          expect(picks).toHaveLength(QUEST_DATA.dailyCount);
          expect(new Set(picks.map((q) => q.id)).size).toBe(picks.length);
          for (const q of picks) expect(questOpen(q, []), `${k} ${q.id}`).toBe(true);
        }
      }
    }
  });
  it('a save with everything open (or not staged) keeps exactly the picks of before', () => {
    for (const k of keys(200)) {
      for (const level of [1, 3]) expect(dailyQuests(k, level, { open: [...STAGE_IDS] }).map((q) => q.id)).toEqual(dailyQuests(k, level).map((q) => q.id));
    }
  });
  it('a place opening only swaps that slot back; a finished stand-in is never taken away', () => {
    // A day whose picks hold a crypt quest: closed it shows a stand-in.
    const k = keys(400).find((key) => dailyQuests(key, 3).some((q) => q.id === 'd_run'))!;
    const d = dayInfo(Date.parse(`${k}T12:00:00Z`), 0);
    const open: StageId[] = STAGE_IDS.filter((id) => id !== 'crypt');
    const slots = dailySlots(k, 3, { open });
    const slot = slots.find((s) => s.standIn && dailyQuests(k, 3)[slots.indexOf(s)]!.id === 'd_run')!;
    expect(slot.quest).toBe(slot.standIn);
    expect(dailyQuests(k, 3, { open: [...STAGE_IDS] }).filter((q) => !dailyQuests(k, 3, { open }).includes(q)).map((q) => q.id)).toEqual(['d_run']);
    // The player finishes the stand-in, then the crypt opens the same day: the finished stand-in stays on the board, claimable.
    let s = { ...createNewPlayer(undefined, 0), player: { ...createNewPlayer(undefined, 0).player, level: 3 } };
    s = doQuest(s, slot.standIn!, d.startMs + 1000);
    const claimId = `daily:${k}:${slot.standIn!.id}`;
    const after = questBoard(s, d, { open: [...STAGE_IDS] });
    expect(after.daily.find((r) => r.claimId === claimId)?.ready).toBe(true);
    expect(after.daily.some((r) => r.claimId === `daily:${k}:d_run`)).toBe(false);
    const paid = claimQuest(s, claimId, d, d.startMs + 5000, { open: [...STAGE_IDS] })!;
    expect(paid.player.wallet.gems).toBe(s.player.wallet.gems + slot.standIn!.gems);
    // Taken: it stays as a Done row, the crypt quest does not come on top the same day (no double reward).
    expect(questBoard(paid, d, { open: [...STAGE_IDS] }).daily.find((r) => r.claimId === claimId)?.claimed).toBe(true);
  });
  it('an event shows only the quests a staged save can do', () => {
    const july = dayInfo(Date.UTC(2026, 6, 5, 12), 0);
    const s = createNewPlayer(undefined, 0);
    const shut = questBoard(s, july, { open: [] }).event!;
    expect(shut.rows.map((r) => r.claimId.split(':').at(-1))).toEqual(['sf_serve']);
    expect(questBoard(s, july, { open: ['lake'] }).event!.rows).toHaveLength(3);
    expect(questBoard(s, july).event!.rows).toHaveLength(3); // not staged: all of them
  });
});

describe('AD7 #4: one Midwinter Lights only', () => {
  it('the quest-board winter event has its own name and no crypt goal', () => {
    const ev = activeEvent('2026-12-20')!.event;
    expect(ev.name).not.toBe('Midwinter Lights');
    expect(ev.quests.some((q) => q.reasons.includes('dungeon_bank'))).toBe(false);
    expect(ev.twist).not.toMatch(/planned|T-FUN/);
  });
  it('the 14 Dec letter tells a save without the land what to do, and stays a valid letter', () => {
    const l = UPDATE_LETTERS.find((x) => x.id === '2026-12-14')!;
    expect(l.lines.some((t) => /No land of your own yet/.test(t))).toBe(true);
    expect(checkLetters(UPDATE_LETTERS)).toEqual([]);
  });
});

describe('Long Nights follows Midwinter in UTC while dailies stay local', () => {
  const { startMs, endMs } = midwinterWindow(2026);
  const brew = QUEST_DATA.events.find((e) => e.id === 'midwinter_lights')!.quests.find((q) => q.id === 'ml_brew')!;
  const claimId = 'event:midwinter_lights:2026-12-15:ml_brew';

  it.each([-60, 480])('starts and ends at the festival boundary with offset %i', (offset) => {
    const s = doQuest(createNewPlayer(undefined, 0), brew, startMs - 1);
    const board = (at: number) => questBoard(s, dayInfo(at, offset));
    expect(board(startMs - 1).event).toBeNull();
    expect(board(startMs).event?.rows).toHaveLength(3);
    expect(board(endMs - 1).event?.rows.find((r) => r.claimId === claimId)).toMatchObject(
      offset === -60 ? { progress: 3, ready: true } : { progress: 2, ready: false },
    );
    expect(activeEvent(dayInfo(endMs, offset))).toBeNull();
    if (offset === -60) expect(board(endMs).event?.rows).toMatchObject([{ claimId, late: true, ready: true }]);
    else expect(board(endMs).event).toBeNull();
    expect(board(endMs).daily[0]!.claimId).toContain(offset < 0 ? '2027-01-06' : '2027-01-05');
  });

  it.each([false, true])('keeps the first local hour of 2026 through late collection (folded = %s)', (fold) => {
    const midnight = startMs - 3_600_000;
    const work = doQuest(createNewPlayer(undefined, 0), brew, midnight - 1);
    const partial = fold ? foldLedger(work, 0) : work;
    const day = dayInfo(startMs + 1, -60);
    expect(questBoard(partial, day).event?.rows.find((r) => r.claimId === claimId)).toMatchObject({ progress: 2, ready: false });
    const done = applyChange(partial, { reason: 'brew', materials: { wood: 1 } }, startMs)!;
    const late = dayInfo(endMs, -60);
    const paid = claimQuest(done, claimId, late, endMs)!;
    expect(paid.player.wallet.gems).toBe(done.player.wallet.gems + 25);
    expect(claimQuest(paid, claimId, late, endMs)).toBeNull();
  });

  it('uses only UTC for the next Long Nights opening', () => {
    const next = midwinterWindow(2027).startMs;
    const s = doQuest(createNewPlayer(undefined, 0), brew, next - 1);
    expect(questBoard(s, dayInfo(next + 10, -60)).event?.rows.find((r) => r.claimId.endsWith(':ml_brew')))
      .toMatchObject({ progress: 2, ready: false });
  });

  it.each([false, true])('excludes the batch at the cutoff from both board and payout (folded = %s)', (fold) => {
    const s = doQuest(createNewPlayer(undefined, 0), brew, endMs - brew.target + 1);
    const state = fold ? foldLedger(s, 0) : s;
    const day = dayInfo(endMs + 3_600_000, 0);
    expect(questBoard(state, day).event).toBeNull();
    expect(claimQuest(state, claimId, day, day.startMs + 3_600_000)).toBeNull();
  });

  it('keeps an earned reward for exactly one UTC day and pays once', () => {
    const s = doQuest(createNewPlayer(undefined, 0), brew, endMs - brew.target);
    const at = endMs + 86_400_000 - 1;
    const day = dayInfo(at, -60);
    expect(questBoard(s, day).event).toMatchObject({ blurb: expect.stringContaining('ended'), rows: [{ claimId, late: true, ready: true }] });
    const paid = claimQuest(s, claimId, day, at)!;
    expect(paid.player.wallet.gems).toBe(s.player.wallet.gems + brew.gems);
    expect(claimQuest(paid, claimId, day, at)).toBeNull();
    expect(claimQuest(s, claimId, dayInfo(at + 1, 480), at + 1)).toBeNull();
    expect(questBoard(s, dayInfo(midwinterWindow(2027).startMs, 480)).event?.rows.find((r) => r.claimId.endsWith(':ml_brew')))
      .toMatchObject({ progress: 0, claimId: 'event:midwinter_lights:2027-12-15:ml_brew' });
  });
});

describe('AD7 #7: a finished daily is not lost at midnight', () => {
  const today = dayInfo(Date.UTC(2026, 10, 18, 9), 0);
  const yday = dayInfo(Date.UTC(2026, 10, 17, 9), 0);
  it("yesterday's done, untaken dailies wait one more day (marked late), are paid once, then leave the board", () => {
    let s = createNewPlayer(undefined, 0);
    const q = dailyQuests(yday.key, 1)[0]!;
    s = doQuest(s, q, yday.startMs + 1000);
    const claimId = `daily:${yday.key}:${q.id}`;
    const row = questBoard(s, today).daily.find((r) => r.claimId === claimId)!;
    expect(row).toMatchObject({ ready: true, late: true });
    expect(questBoard(s, today).daily.filter((r) => !r.late)).toHaveLength(QUEST_DATA.dailyCount);
    const paid = claimQuest(s, claimId, today, today.startMs + 5000)!;
    expect(paid.player.wallet.gems).toBe(s.player.wallet.gems + q.gems);
    expect(questBoard(paid, today).daily.some((r) => r.claimId === claimId)).toBe(false);
    expect(claimQuest(paid, claimId, today, today.startMs + 6000)).toBeNull();
    // Two days later it is gone (one more day, not for ever); an unfinished one of yesterday never shows.
    const later = dayInfo(Date.UTC(2026, 10, 19, 9), 0);
    expect(questBoard(s, later).daily.some((r) => r.claimId === claimId)).toBe(false);
    expect(questBoard(createNewPlayer(undefined, 0), today).daily.some((r) => r.late)).toBe(false);
  });
  it('a claim of yesterday is kept long enough that a clock flip back one day never pays it twice', () => {
    let s = createNewPlayer(undefined, 0);
    const q = dailyQuests(yday.key, 1)[0]!;
    s = doQuest(s, q, yday.startMs + 1000);
    const claimId = `daily:${yday.key}:${q.id}`;
    s = claimQuest(s, claimId, today, today.startMs + 5000)!;
    // A claim the day after (prunes old claims) and a flip back to today: still taken.
    const next = dayInfo(Date.UTC(2026, 10, 19, 9), 0);
    const other = questBoard(s, next).daily.find((r) => r.ready);
    if (other) s = claimQuest(s, other.claimId, next, next.startMs + 10)!;
    s = doQuest(s, dailyQuests(next.key, 1)[0]!, next.startMs + 100);
    const r = questBoard(s, next).daily.find((x) => x.ready && !x.claimed);
    if (r) s = claimQuest(s, r.claimId, next, next.startMs + 9000)!;
    expect(s.quests.claimed).toContain(claimId);
    expect(questBoard(s, today).daily.some((x) => x.claimId === claimId && x.ready)).toBe(false);
  });
  it('an event that ended yesterday keeps its done, untaken rows one more day', () => {
    const ev = QUEST_DATA.events.find((e) => e.id === 'harvest_feast')!;
    const q = ev.quests[0]!;
    let s = createNewPlayer(undefined, 0);
    s = doQuest(s, q, Date.UTC(2026, 10, 20, 12));
    const after = dayInfo(Date.UTC(2026, 10, 25, 9), 0); // the feast ran to 11-24
    const board = questBoard(s, after);
    const row = board.event?.rows.find((r) => r.claimId.endsWith(`:${q.id}`));
    expect(row).toMatchObject({ ready: true, late: true });
    expect(claimQuest(s, row!.claimId, after, after.startMs + 10)).not.toBeNull();
    expect(questBoard(s, dayInfo(Date.UTC(2026, 10, 26, 9), 0)).event).toBeNull();
  });
});

describe('AD7 #9: a full claw token pouch is said, never silent', () => {
  it('clawTokensOver / clawTokensLostBy count what the cap drops', () => {
    expect(clawTokensOver({ tokens: CLAW_TOKEN_CAP - 1, freeDay: '', freeUsed: 0, pile: null }, 1)).toBe(0);
    expect(clawTokensOver({ tokens: CLAW_TOKEN_CAP, freeDay: '', freeUsed: 0, pile: null }, 2)).toBe(2);
    expect(clawTokensOver(undefined, 0)).toBe(0);
    const s = createNewPlayer(undefined, 0);
    const full = { ...s, tavern: { ...s.tavern, claw: { ...s.tavern.claw, tokens: CLAW_TOKEN_CAP } } };
    expect(clawTokensLostBy(full, full, 1)).toBe(1);
    const one = { ...s, tavern: { ...s.tavern, claw: { ...s.tavern.claw, tokens: 1 } } };
    expect(clawTokensLostBy(s, one, 1)).toBe(0);
    expect(clawPouchFullText(1)).toContain(`(${CLAW_TOKEN_CAP})`);
  });
  it('a night that ends with a full pouch says so on its card and gives no "+1"', () => {
    const s = createNewPlayer(undefined, 0);
    const night = { startedAt: 0, leftMs: 1000, served: 2, gems: 10, tips: 0, extra: 0, perfect: 0, seats: {}, bestSeat: null };
    const full: GameState = { ...s, tavern: { ...s.tavern, night, claw: { ...s.tavern.claw, tokens: CLAW_TOKEN_CAP } } };
    const card = nightCard(endNight(full, 'left').tavern)!;
    expect(card.tokens).toBe(Math.max(0, CLAW_TOKENS_NIGHT - CLAW_TOKENS_NIGHT));
    expect(card.tokensLost).toBe(CLAW_TOKENS_NIGHT);
    const room: GameState = { ...full, tavern: { ...full.tavern, claw: { ...full.tavern.claw, tokens: 0 } } };
    const ok = endNight(room, 'left');
    expect(nightCard(ok.tavern)).toMatchObject({ tokens: CLAW_TOKENS_NIGHT });
    expect(nightCard(ok.tavern)!.tokensLost).toBeUndefined();
    expect(ok.tavern.claw.tokens).toBe(CLAW_TOKENS_NIGHT);
  });
});
