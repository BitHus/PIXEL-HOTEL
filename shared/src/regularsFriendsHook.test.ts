// D10 B4 hook (guests.ts 'enter' phase): a regular who steps in while a friend is inside gets a shared line after their own.
import { describe, expect, it } from 'vitest';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { enterSpot } from './guestSpacing.ts';
import { REGULAR_FRIENDS, friendLine, regularKey, regularOf } from './regulars.ts';
import { regularLook } from './regularsStory.ts';
import { seededRng } from './rng.ts';
import type { Guest } from './tavern.ts';
import { tavernWorld, withAle } from './tavernTest.ts';

const guest = (id: number, regular: string, phase: Guest['phase'], x: number, y: number): Guest => ({
  id, kind: 'browser', look: regularLook(regularOf(regular)!), x, y, facing: 'up', path: [], speed: 72, phase, groupId: id, seat: null,
  seated: false, tolerance: 1, waitMs: 0, order: null, patienceMs: 60_000, warned: false, talkInMs: 5000, sipInMs: 0, reaction: null, regular,
});

/** Gorran (-1) steps in now; Brannoc (-2) already stands in the room when `friend` is true. */
function scene(friend: boolean, gorranVisits: number): GameState {
  const s = withAle();
  const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
  const at = enterSpot(room);
  const guests = [guest(-1, 'old_gorran', 'enter', at.x, at.y)];
  if (friend) guests.push(guest(-2, 'brannoc_flint', 'no_seat', at.x - 64, at.y - 64));
  const seen = { ...s.player.seen, [regularKey('old_gorran')]: { count: gorranVisits, firstSeenAt: 0 } };
  return { ...s, player: { ...s.player, seen }, tavern: { ...s.tavern, guests } };
}

const says = (s: GameState): { guestId: number; text: string }[] => {
  const r = stepTavern(s, { ...tavernWorld(s), regulars: true }, 100, seededRng(3), 1000);
  return (r.events as TavernEvent[]).flatMap((e) => (e.t === 'say' && e.guestId < 0 ? [{ guestId: e.guestId, text: e.text }] : []));
};
const friendTexts = new Set(REGULAR_FRIENDS.flatMap((f) => f.lines.map((l) => l.text)));

// (No seat is free in this scene, so a "no seat" line follows; the friend line sits right after Gorran's own hello.)
describe('D10 B4 friend line on arrival', () => {
  it('a friend inside: Gorran says his own line, then the shared line by whoever it belongs to (deterministic by visits)', () => {
    const out = says(scene(true, 0));
    const fl = friendLine('old_gorran', ['brannoc_flint'], 0)!;
    expect(fl).not.toBeNull();
    expect(out[0]!.guestId).toBe(-1);
    expect(friendTexts.has(out[0]!.text)).toBe(false);
    expect(out[1]).toEqual({ guestId: fl.by === 'old_gorran' ? -1 : -2, text: fl.text });
    expect(out.filter((o) => friendTexts.has(o.text)).length).toBe(1);
  });
  it('a story step that is due comes alone: no shared line on that arrival', () => {
    const out = says(scene(true, 1)); // 1 visit = heart 1: story step 1 is told
    expect(out[0]!.text).toBe(regularOf('old_gorran')!.story![0]);
    expect(out.some((o) => friendTexts.has(o.text))).toBe(false);
  });
  it('no friend inside: no shared line', () => {
    const out = says(scene(false, 0));
    expect(out[0]!.guestId).toBe(-1);
    expect(out.some((o) => friendTexts.has(o.text))).toBe(false);
  });
});
