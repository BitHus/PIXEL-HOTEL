// Midwinter comes back every year: each window starts with fresh tasks, stall stock and chest, and nothing earned the year before is lost.
import { describe, expect, it } from 'vitest';
import { MIDWINTER_END_MS, MIDWINTER_START_MS, SAVE_VERSION } from '../config.ts';
import type { GameState } from '../gameState.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { readSave, toSaveText } from '../save.ts';
import { calendarWall } from '../tavernCalendar.ts';
import { claimMidwinter, midwinterBoughs, midwinterOf, midwinterOpen, midwinterView, noteMidwinterServe, type MidwinterProgress } from './midwinter.ts';
import { openMidwinterChest } from './midwinterChest.ts';
import { buyMidwinterStall, earnMidwinterTickets, midwinterStallOpen, midwinterStallView } from './midwinterTickets.ts';

const Y26 = MIDWINTER_START_MS + 1000;
const Y27 = Date.UTC(2027, 11, 15);
const Y28 = Date.UTC(2028, 11, 15);
const DONE = { served: 5, lit: [0, 1, 2], boughs: 1, claimed: false };

/** A save of this December as the live game wrote it: no year in it, through the real save text. */
function oldSave(p: Partial<MidwinterProgress>, tickets = 0): GameState {
  const s = createNewPlayer(undefined, 0);
  const text = toSaveText({ ...s, player: { ...s.player, materials: { ...s.player.materials, midwinter_ticket: tickets } }, events: { midwinter: { ...DONE, ...p } } }, Y26);
  expect(JSON.parse(text).version).toBe(SAVE_VERSION);
  const back = readSave(text);
  if (!back.ok) throw new Error('save');
  return back.state;
}

/** Does the three tasks of the event year of `at` and takes its reward and chest. */
function finish(state: GameState, at: number): GameState {
  const s = { ...state, events: { midwinter: { ...midwinterOf(state, at), served: 5, lit: [0, 1, 2], boughs: 1 } } };
  return openMidwinterChest(claimMidwinter(s, at)!, seededRng(1), at)!.state;
}

describe('Midwinter every year', () => {
  it('runs 15 Dec to 5 Jan each year, the stall a week longer, never before 2026', () => {
    for (const y of [2026, 2027, 2028, 2031]) {
      const [a, b] = [Date.UTC(y, 11, 15), Date.UTC(y + 1, 0, 6)];
      expect([midwinterOpen(a - 1), midwinterOpen(a), midwinterOpen(b - 1), midwinterOpen(b)]).toEqual([false, true, true, false]);
      expect([midwinterStallOpen(b), midwinterStallOpen(Date.UTC(y + 1, 0, 13) - 1), midwinterStallOpen(Date.UTC(y + 1, 0, 13))]).toEqual([true, true, false]);
      expect(midwinterView(createNewPlayer(undefined, 0), a)).toMatchObject({ label: `Midwinter Lights ${y}`, startMs: a, endMs: b, ended: false });
    }
    expect(midwinterOpen(Date.UTC(2025, 11, 20))).toBe(false);
    expect(calendarWall(Y27).some((w) => w.festivals.some((f) => f.id === 'midwinter'))).toBe(true);
  });

  it('an old save with everything taken keeps it all year and starts empty on 15 Dec 2027', () => {
    const s = oldSave({ claimed: true, chest: true, shop: { streak: 3, lastAt: Y26, earned: 90, bought: { fur_mantle: 1, midwinter_banner: 1 } } }, 130);
    for (const t of [Y26, MIDWINTER_END_MS, Date.UTC(2027, 5, 1), Y27 - 1]) {
      expect(midwinterView(s, t)).toMatchObject({ claimed: true, canClaim: false, chest: 'opened' });
      expect(openMidwinterChest(s, seededRng(1), t)).toBeNull();
      expect(claimMidwinter(s, t)).toBeNull();
    }
    const v = midwinterView(s, Y27);
    expect(v).toMatchObject({ claimed: false, canClaim: false, done: false, chest: 'later' });
    expect(v.tasks.map((t) => t.have)).toEqual([0, 0, 0]);
    expect(v.lanterns.some((l) => l.lit)).toBe(false);
    expect(openMidwinterChest(s, seededRng(1), Y27)).toBeNull();
    const stall = midwinterStallView(s, Y27);
    expect(stall).toMatchObject({ tickets: 130, earned: 0 }); // left-over tickets stay
    expect(stall.rows.every((r) => r.left === r.stock)).toBe(true);
    const buy = buyMidwinterStall(s, 'fur_mantle', Y27);
    expect(buy.ok && buy.state.player.materials.midwinter_ticket).toBe(10);
  });

  it('the new year is played, saved and closed like the first one; the year after it is fresh again', () => {
    let s = oldSave({ claimed: true, chest: true });
    for (let i = 0; i < 5; i++) s = noteMidwinterServe(s, 'roasted_turnip', Y27);
    s = midwinterBoughs(earnMidwinterTickets(s, 'root_ale', Y27).state, Y27).state;
    s = { ...s, events: { midwinter: { ...midwinterOf(s, Y27), lit: [0, 1, 2] } } };
    const back = readSave(toSaveText(s, Y27));
    if (!back.ok) throw new Error('save');
    const c = claimMidwinter(back.state, Y27)!;
    const o = openMidwinterChest(c, seededRng(1), Y27)!.state;
    expect(claimMidwinter(o, Y27)).toBeNull();
    expect(openMidwinterChest(o, seededRng(1), Y27)).toBeNull();
    expect(midwinterView(o, Y28)).toMatchObject({ claimed: false, done: false, chest: 'later' });
  });

  it('a reward and chest nobody took wait on in the new year, once, beside the fresh tasks', () => {
    let s = noteMidwinterServe(oldSave({}), 'roasted_turnip', Y27); // the first new progress must not wipe them
    expect(midwinterView(s, Y27)).toMatchObject({ canClaim: true, chest: 'waits', done: false });
    expect(midwinterView(s, Y27).rewards.materials).toEqual({ midwinter_stamp_2026: 1 });
    s = claimMidwinter(s, Y27)!;
    expect(s.player.materials.midwinter_stamp_2026).toBe(1);
    expect(claimMidwinter(s, Y27)).toBeNull();
    s = openMidwinterChest(s, seededRng(1), Y27)!.state;
    expect(openMidwinterChest(s, seededRng(1), Y27)).toBeNull();
    expect(midwinterView(s, Y27)).toMatchObject({ canClaim: false, chest: 'later' });
    expect(midwinterOf(s, Y27).served).toBe(1);
    // Untouched for two years, still there.
    expect(midwinterView(oldSave({}), Y28)).toMatchObject({ canClaim: true, chest: 'waits' });
  });

  it('unfinished tasks leave nothing behind, and a later year never hands out the 2026 stamp', () => {
    expect(midwinterView(oldSave({ served: 4 }), Y27)).toMatchObject({ canClaim: false, chest: 'later' });
    const s = oldSave({ claimed: true, chest: true });
    expect(midwinterView(s, Y27).rewards).toEqual({ furniture: ['midwinter_lantern_string'], materials: {} });
    const paid = finish(s, Y27);
    expect(paid.player.materials.midwinter_stamp_2026).toBeUndefined();
    expect(midwinterView(paid, Y28).rewards.materials).toEqual({});
  });

  it('a device clock set back never brings a taken reward back', () => {
    const s = finish(oldSave({ claimed: true, chest: true }), Y27);
    expect(midwinterView(s, Y26)).toMatchObject({ claimed: true, canClaim: false, chest: 'opened' });
    expect(claimMidwinter(s, Y26)).toBeNull();
    expect(openMidwinterChest(s, seededRng(1), Y26)).toBeNull();
  });

  it('a clock years ahead does not lock the years between, and no year ever pays twice', () => {
    const Y30 = Date.UTC(2030, 11, 15);
    let s = finish(oldSave({ claimed: true, chest: true, shop: { streak: 0, lastAt: 0, earned: 0, bought: { fur_mantle: 1 } } }), Y30);
    for (const y of [Y27, Y28, Date.UTC(2029, 11, 15)]) {
      expect(midwinterView(s, y)).toMatchObject({ claimed: false, canClaim: false, done: false, chest: 'later' });
      expect(midwinterStallView(s, y).rows.every((r) => r.left === r.stock)).toBe(true);
      s = finish(s, y);
    }
    for (const y of [Y30, Date.UTC(2029, 11, 15), Y28, Y27, Y26, Y27, Y30]) {
      s = noteMidwinterServe(s, 'roasted_turnip', y); // writes there and back must not wipe a taken year
      s = midwinterBoughs(s, y).state;
      expect(midwinterView(s, y)).toMatchObject({ claimed: true, canClaim: false, chest: 'opened' });
      expect(claimMidwinter(s, y)).toBeNull();
      expect(openMidwinterChest(s, seededRng(1), y)).toBeNull();
    }
    expect(midwinterStallView(s, Y26).rows.find((r) => r.id === 'fur_mantle')?.left).toBe(0);
  });

  it('half a year of a wrong clock waits for its own year', () => {
    const ahead = noteMidwinterServe(oldSave({ served: 2, lit: [0], boughs: 0 }), 'roasted_turnip', Y28);
    expect(midwinterOf(ahead, Y26)).toMatchObject({ served: 2, lit: [0] }); // this year's work is kept
    expect(midwinterOf(noteMidwinterServe(ahead, 'roasted_turnip', Y26), Y28).served).toBe(1);
  });

  it('the reward line names the year the reward is from', () => {
    expect(midwinterView(oldSave({}), Y27)).toMatchObject({ label: 'Midwinter Lights 2027', rewardLabel: 'Midwinter Lights 2026' });
    expect(midwinterView(oldSave({ claimed: true }), Y27).rewardLabel).toBe('Midwinter Lights 2027');
  });
});
