import { describe, expect, it } from 'vitest';
import { hintDragged, hintEnter, hintFloorTap, initStickHint } from './stickHintRule.ts';
import { STICK_HINT_DONE_MS, STICK_HINT_MAX_RUNS, THUMB_NUDGE_WINDOW_MS } from './thumbsConfig.ts';

describe('TWO THUMBS first-time hint', () => {
  it('shows on the first run entries only', () => {
    let s = initStickHint(false, 0);
    const shown: boolean[] = [];
    for (let i = 0; i < STICK_HINT_MAX_RUNS + 2; i++) {
      const r = hintEnter(s);
      s = r.state;
      shown.push(r.show);
    }
    expect(shown).toEqual([true, true, true, false, false]);
  });

  it('is done for good after 2 s of stick drag in total', () => {
    let s = hintEnter(initStickHint(false, 0)).state;
    s = hintDragged(s, STICK_HINT_DONE_MS / 2);
    expect(s.done).toBe(false);
    s = hintDragged(s, STICK_HINT_DONE_MS / 2);
    expect(s.done).toBe(true);
    expect(hintEnter(s).show).toBe(false);
  });

  it('a stored done never shows', () => expect(hintEnter(initStickHint(true, 0)).show).toBe(false));

  it('nudge: 3 floor taps within 10 s pulse once; a stick push resets the count', () => {
    let s = hintEnter(initStickHint(true, 3)).state;
    const pulses: boolean[] = [];
    for (const t of [0, 1000, 2000, 3000, 4000, 5000]) {
      const r = hintFloorTap(s, t);
      s = r.state;
      pulses.push(r.pulse);
    }
    expect(pulses).toEqual([false, false, true, false, false, false]);
    let q = initStickHint(false, 0);
    q = hintFloorTap(q, 0).state;
    q = hintFloorTap(q, 100).state;
    q = hintDragged(q, 50);
    expect(hintFloorTap(q, 200).pulse).toBe(false);
    // Taps further apart than the window never add up.
    let w = initStickHint(false, 0);
    w = hintFloorTap(w, 0).state;
    w = hintFloorTap(w, THUMB_NUDGE_WINDOW_MS + 1).state;
    expect(hintFloorTap(w, THUMB_NUDGE_WINDOW_MS + 2).pulse).toBe(false);
  });

  it('a new run entry arms the nudge again', () => {
    let s = initStickHint(true, 3);
    for (const t of [0, 1, 2]) s = hintFloorTap(s, t).state;
    expect(s.nudged).toBe(true);
    expect(hintEnter(s).state.nudged).toBe(false);
  });
});
