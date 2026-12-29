import { FROG_BEATS, readingMs } from '@pixel-hotel/shared';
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
/** A talk of more than one line. */
const long = FROG_BEATS.find((b) => b.id === 'ch1_end')!;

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
    t.tick(0, long, true, true);
    t.tick(TALK_AFTER_MS, long, true, true);
    t.tick(60_000, long, false, true);
    expect(now()?.line).toBe(long.lines[0]);
    t.tick(61_000, long, true, true);
    expect(now()?.line).toBe(long.lines[0]);
    t.tick(62_000, long, true, true);
    expect(now()?.line).toBe(long.lines[1]);
    now()?.onSkip();
    expect(told).toEqual([long.id]);
  });
  it('what he asked for is done: the talk ends at once and counts as told; a chat by the hearth stays', () => {
    const { t, told, now } = setup();
    t.tick(0, later, true, true);
    t.tick(TALK_AFTER_MS, later, true, true);
    expect(t.beat).toBe(later.id);
    t.drop();
    expect(now()).toBeNull();
    expect(t.beat).toBeNull();
    expect(told).toEqual([later.id]);
    t.chat(['Nice fire.']);
    t.drop();
    expect(now()?.line).toBe('Nice fire.');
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
  it('ONE VOICE: an order silences him at once, also halfway a line; the cut line comes back when nobody waits, a read one does not', () => {
    const { t, told, now } = setup();
    const from = TALK_AFTER_MS;
    t.tick(0, long, true, true);
    t.tick(from, long, true, true);
    t.tick(from + 100, long, true, true, 'waits');
    expect(now()).toBeNull();
    expect(t.talking).toBe(false);
    t.tick(from + 9000, null, true, true, 'serving');
    t.tick(from + 9500, null, true, true);
    t.tick(from + 9500 + TALK_AFTER_MS, null, true, true);
    expect(now()?.line).toBe(long.lines[0]);
    t.tick(from + 9500 + TALK_AFTER_MS + readingMs(long.lines[0]!), null, true, true, 'waits');
    expect(now()).toBeNull();
    t.tick(40_000, null, true, true);
    t.tick(40_000 + TALK_AFTER_MS, null, true, true);
    expect(now()?.line).toBe(long.lines[1]);
    expect(told).toEqual([]);
  });
  it('29 DEC: his hello is one line without a button; an order ends it for good; no talk starts while a guest waits', () => {
    const { t, told, now } = setup();
    expect(hello.lines).toHaveLength(1);
    t.tick(0, hello, true, true);
    t.tick(400, hello, true, true);
    expect(now()?.only).toBe(true);
    t.tick(500, hello, true, true, 'waits');
    expect(now()).toBeNull();
    expect(told).toEqual([hello.id]);
    const b = setup();
    b.t.tick(0, hello, true, true, 'waits');
    b.t.tick(5000, hello, true, true, 'waits');
    expect(b.now()).toBeNull();
  });
});
