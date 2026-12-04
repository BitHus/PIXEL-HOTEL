import { describe, expect, it } from 'vitest';
import { PEEK_IDLE, PEEK_WINDOW_MS, type PeekState, peekStep } from './guidePeek.ts';

/** Runs frames of 16 ms; `busy(t)` says if the avatar walks / a finger is down at time t. Returns how many frames were allowed to nudge. */
function run(s: PeekState, key: string | null, from: number, to: number, busy: (t: number) => boolean = () => false): { state: PeekState; nudges: number } {
  let state = s;
  let nudges = 0;
  for (let t = from; t < to; t += 16) {
    const r = peekStep(state, key, t, busy(t));
    state = r.state;
    if (r.allow) nudges++;
  }
  return { state, nudges };
}

describe('guide peek once (owner bug: the screen locks on a filled barrel)', () => {
  it('REPRO: a target that stays pointed never pulls the view back after a walk', () => {
    // The barrel is the guide target the whole time. Stand (peek), walk away 2 s, stand 10 s: no nudge after the walk.
    const a = run(PEEK_IDLE, 'barrel', 0, 1000);
    expect(a.nudges).toBeGreaterThan(0);
    const b = run(a.state, 'barrel', 1000, 3000, () => true);
    expect(b.nudges).toBe(0);
    const c = run(b.state, 'barrel', 3000, 13_000);
    expect(c.nudges).toBe(0);
  });

  it('a target peeks only within the window, then stops even while the avatar keeps standing', () => {
    const a = run(PEEK_IDLE, 'stove', 0, 10_000);
    expect(a.nudges * 16).toBeLessThanOrEqual(PEEK_WINDOW_MS + 16);
    expect(a.state.done).toBe(true);
  });

  it('a passive mark (key null: the brew-wait barrel, any ready station) never peeks', () => {
    expect(run(PEEK_IDLE, null, 0, 10_000).nudges).toBe(0);
  });

  it('N stations: switching between ready stations as passive marks never peeks; a NEW explicit step peeks once', () => {
    let s = PEEK_IDLE;
    for (let i = 0; i < 20; i++) s = run(s, null, i * 500, i * 500 + 500).state;
    expect(s).toEqual(PEEK_IDLE);
    const first = run(s, 'step:cook', 10_000, 13_000);
    expect(first.nudges).toBeGreaterThan(0);
    const again = run(first.state, 'step:cook', 13_000, 20_000);
    expect(again.nudges).toBe(0);
    const next = run(again.state, 'step:serve', 20_000, 21_000);
    expect(next.nudges).toBeGreaterThan(0);
  });

  it('a step that opens while the avatar walks waits for the first still frame (new players still get the peek)', () => {
    const walking = run(PEEK_IDLE, 'step:brew', 0, 2000, () => true);
    expect(walking.nudges).toBe(0);
    expect(walking.state.done).toBe(false);
    expect(run(walking.state, 'step:brew', 2000, 3000).nudges).toBeGreaterThan(0);
  });

  it('a press during the peek ends it at once', () => {
    const a = run(PEEK_IDLE, 'tap', 0, 300);
    const b = peekStep(a.state, 'tap', 316, true);
    expect(b.state.done).toBe(true);
    expect(run(b.state, 'tap', 332, 5000).nudges).toBe(0);
  });
});
