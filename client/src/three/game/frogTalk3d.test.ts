import { FROG_BEATS } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { createFrogTalk, TALK_AFTER_MS, TALK_FIRST_MS } from './frogTalk3d.ts';
import type { GuideTalk } from './guideCard3d.ts';

vi.mock('./guideCard3d.ts', () => ({}));

function setup() {
  let shown: GuideTalk | null = null;
  const told: (string | null)[] = [];
  const t = createFrogTalk({ show: (x) => (shown = x), told: (id) => told.push(id) });
  return { t, told, now: () => shown as GuideTalk | null };
}
const hello = FROG_BEATS[0]!;
const later = FROG_BEATS[1]!;

describe('the frog talks', () => {
  it('the first words of a new game come within half a second, the last line ends the talk', () => {
    const { t, told, now } = setup();
    t.tick(0, hello, true, true);
    t.tick(TALK_FIRST_MS, hello, true, true);
    expect(TALK_FIRST_MS).toBeLessThanOrEqual(500);
    expect(now()?.line).toBe(hello.lines[0]);
    for (const l of hello.lines) {
      expect(now()?.line).toBe(l);
      now()?.onNext();
    }
    expect(now()).toBeNull();
    expect(told).toEqual([hello.id]);
  });
  it('goes on by itself (never stuck), waits under a panel, and Skip ends it', () => {
    const { t, told, now } = setup();
    t.tick(0, hello, true, true);
    t.tick(400, hello, true, true);
    t.tick(60_000, hello, false, true);
    expect(now()?.line).toBe(hello.lines[0]);
    t.tick(61_000, hello, true, true);
    expect(now()?.line).toBe(hello.lines[0]);
    t.tick(62_000, hello, true, true);
    expect(now()?.line).toBe(hello.lines[1]);
    now()?.onSkip();
    expect(told).toEqual([hello.id]);
  });
  it('a later talk waits for a calm moment; walking out of the tavern ends a talk', () => {
    const { t, told, now } = setup();
    t.tick(0, later, true, true);
    t.tick(TALK_AFTER_MS - 1, later, false, true); // a panel opened: the wait starts over
    t.tick(TALK_AFTER_MS, later, true, true);
    expect(now()).toBeNull();
    t.tick(TALK_AFTER_MS * 2, later, true, true);
    expect(now()?.line).toBe(later.lines[0]);
    t.tick(TALK_AFTER_MS * 2 + 1, null, true, false);
    expect(told).toEqual([later.id]);
  });
});
