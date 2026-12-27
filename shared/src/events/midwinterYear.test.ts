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
    expect(midwinterView(oldSave({ claimed: true, chest: true }), Y27).rewards).toEqual({ furniture: ['midwinter_lantern_string'], materials: {} });
  });

  it('a device clock set back never brings a taken reward back', () => {
    const s: GameState = { ...oldSave({}), events: { midwinter: { ...DONE, claimed: true, chest: true, year: 2027 } } };
    expect(claimMidwinter(s, Y26)).toBeNull();
    expect(openMidwinterChest(s, seededRng(1), Y26)).toBeNull();
  });
});
