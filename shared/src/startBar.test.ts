import { describe, expect, it } from 'vitest';
import { BAR_START_FIRST_GUEST_MS, BAR_START_PIECES, FIRST_EVENING_GUESTS, GUIDE_V2_TEXT_MAX_WORDS, SAVE_VERSION } from './config.ts';
import { behindAllReachable, behindPoint, getFurnitureType, roomBlockers } from './furniture.ts';
import { guideV2Current, guideV2Phase, openBonus, skipTurnStep } from './index.ts';
import { DEFAULT_NEW_PLAYER, configForChoice, createNewPlayer } from './newPlayer.ts';
import { floorStyleAt, mainShiftOf, roomAnnex } from './room.ts';
import { readSave, toSaveText } from './save.ts';
import {
  FIRST_EVENING_NEW, START_BAR_TEXT, barStart, barStartGuide, eveningCount, eveningEvent, eveningLine, eveningNext, parseFirstEvening, serializeFirstEvening, startVariantOf,
} from './startBar.ts';
import { tavernSeats } from './tavern.ts';

const classic = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
const bar = createNewPlayer({ ...DEFAULT_NEW_PLAYER, start: 'bar' }, 0);
const inTavern = (s: typeof bar) => s.items.filter((i) => i.roomId === s.tavern.roomId);
const count = (s: typeof bar, typeId: string): number => inTavern(s).filter((i) => i.typeId === typeId).length;

describe('START BEHIND YOUR BAR: the variant', () => {
  it('only "bar" names the trial start', () => {
    expect(startVariantOf('bar')).toBe('bar');
    for (const v of [null, undefined, '', 'realm', 'BAR']) expect(startVariantOf(v)).toBe('classic');
  });

  it("today's start is untouched", () => {
    expect(createNewPlayer(undefined, 0)).toEqual(classic);
    expect(classic.rooms.find((r) => r.id === classic.tavern.roomId)!.floorCells).toBeUndefined();
    expect(count(classic, 'bar')).toBeGreaterThan(BAR_START_PIECES);
  });

  it('a choice carries the variant into the config', () => {
    const choice = { name: 'Tess', look: DEFAULT_NEW_PLAYER.look, hotelShape: DEFAULT_NEW_PLAYER.hotelShape };
    expect(configForChoice(choice)!.start).toBeUndefined();
    expect(configForChoice({ ...choice, start: 'classic' })!.start).toBeUndefined();
    expect(configForChoice({ ...choice, start: 'bar' })!.start).toBe('bar');
  });
});

describe('START BEHIND YOUR BAR: the shabby tavern', () => {
  it('has a short bar with the register and ONE tap stand, loaded', () => {
    expect(count(bar, 'bar')).toBe(BAR_START_PIECES);
    expect(count(bar, 'register')).toBe(1);
    expect(count(bar, 'tap_stand')).toBe(1);
    for (const rider of inTavern(bar).filter((i) => i.onItemUid !== null)) expect(inTavern(bar).some((b) => b.uid === rider.onItemUid && b.typeId === 'bar')).toBe(true);
    expect(bar.tavern.taps).toEqual(classic.tavern.taps);
    expect(bar.tavern.taps[0]!.mugs).toBeGreaterThanOrEqual(FIRST_EVENING_GUESTS);
  });

  it('has one table with one stool (owner 22 Dec), no chairs, and still brews, cooks and serves', () => {
    expect(count(bar, 'table')).toBe(1);
    expect(count(bar, 'chair')).toBe(0);
    expect(count(bar, 'bar_stool')).toBe(1);
    for (const id of ['brewing_barrel', 'stove', 'serving_hatch']) expect(count(bar, id)).toBe(1);
    const room = bar.rooms.find((r) => r.id === bar.tavern.roomId)!;
    expect(tavernSeats(bar.items, room.id, roomAnnex(room))).toHaveLength(1);
  });

  it('keeps every staff spot behind the bar reachable', () => {
    const room = bar.rooms.find((r) => r.id === bar.tavern.roomId)!;
    const pieces = inTavern(bar).filter((i) => i.typeId === 'bar');
    expect(behindAllReachable(room, roomBlockers(room, bar.items), pieces.map((p) => behindPoint(p, getFurnitureType('bar'))))).toBe(true);
  });

  it('has a worn floor on the main floor only, never under a piece', () => {
    const room = bar.rooms.find((r) => r.id === bar.tavern.roomId)!;
    const worn = Object.entries(room.floorCells ?? {});
    expect(worn.length).toBeGreaterThanOrEqual(8);
    for (const [key, style] of worn) {
      expect(style).toBe(START_BAR_TEXT.wornStyle);
      const [c, r] = key.split(',').map(Number) as [number, number];
      expect(r * 32).toBeGreaterThanOrEqual(mainShiftOf(room)); // KITCHEN APART: the main floor (the hall) starts under the wall row
      expect(floorStyleAt(room, c, r)).toBe(START_BAR_TEXT.wornStyle);
      expect(inTavern(bar).some((i) => Math.floor(i.x / 32) === c && Math.floor((i.y - 1) / 32) === r)).toBe(false);
    }
  });

  it('brings the first guest at once and changes nothing else', () => {
    expect(bar.tavern.nextGuestInMs).toBe(BAR_START_FIRST_GUEST_MS);
    expect(bar.player).toEqual(classic.player);
    expect(bar.bag).toEqual(classic.bag);
    expect(bar.ledger).toEqual(classic.ledger);
    expect(bar.tavern.menu).toEqual(classic.tavern.menu);
    expect(bar.rooms.filter((r) => r.id !== bar.tavern.roomId)).toEqual(classic.rooms.filter((r) => r.id !== classic.tavern.roomId));
    expect(barStart(bar).items).toEqual(bar.items); // applying it twice changes nothing more
  });

  it('is a valid save of the current version (no SAVE bump)', () => {
    const read = readSave(toSaveText({ ...bar, playerCreated: true }, 5));
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.state.items).toEqual(bar.items);
    expect(SAVE_VERSION).toBeGreaterThan(0);
  });
});

describe('START BEHIND YOUR BAR: the guide and the first evening', () => {
  it('the guide starts at the tap with the thirsty traveller', () => {
    const g = barStartGuide();
    expect(guideV2Phase(g)).toBe('free');
    // TURN STEP (13 Dec): the turn step comes first; it gives way by itself once the first guest waits (turnStepLapses).
    expect(guideV2Current(g)?.id).toBe('turn');
    expect(guideV2Current(skipTurnStep(g))?.id).toBe('pour');
    expect(openBonus(g)?.stepId).toBe('pour');
  });

  it('counts guests and ends with the card after FIRST_EVENING_GUESTS paid', () => {
    let e = FIRST_EVENING_NEW;
    expect(eveningLine(e)).toBe(START_BAR_TEXT.lines[0]);
    for (let k = 1; k <= FIRST_EVENING_GUESTS; k++) {
      e = eveningEvent(e, { t: 'served' });
      expect(e.stage).toBe('evening');
      expect(eveningCount(e)).toBe(`${k} of ${FIRST_EVENING_GUESTS}`);
      if (k === 2) e = eveningEvent(e, { t: 'perfect' });
      e = eveningEvent(e, { t: 'paid', gems: 5 });
    }
    expect(e).toEqual({ stage: 'card', served: FIRST_EVENING_GUESTS, paid: FIRST_EVENING_GUESTS, gems: 5 * FIRST_EVENING_GUESTS, perfect: 1 });
    expect(eveningLine(e)).toBe('');
    expect(eveningEvent(e, { t: 'paid', gems: 9 })).toBe(e); // the card's sums are fixed once it is due
    e = eveningNext(e);
    expect(e.stage).toBe('land');
    e = eveningNext(e);
    expect(e.stage).toBe('done');
    expect(eveningNext(e)).toBe(e);
  });

  it('the last line repeats when more guests are served than the evening needs', () => {
    const e = { ...FIRST_EVENING_NEW, served: 99 };
    expect(eveningLine(e)).toBe(START_BAR_TEXT.lines.at(-1));
    expect(eveningCount(e)).toBe(`${FIRST_EVENING_GUESTS} of ${FIRST_EVENING_GUESTS}`);
  });

  it('round-trips through device storage and ignores junk', () => {
    const e = { stage: 'land' as const, served: 4, paid: 4, gems: 31, perfect: 2 };
    expect(parseFirstEvening(serializeFirstEvening(e))).toEqual(e);
    expect(parseFirstEvening(null)).toBeNull();
    expect(parseFirstEvening('nope')).toBeNull();
    expect(parseFirstEvening('{"stage":"party"}')).toBeNull();
    expect(parseFirstEvening('{"stage":"evening","served":-3,"gems":"x"}')).toEqual(FIRST_EVENING_NEW);
  });

  it('the texts fit the chip, say "first night" and say your land comes later', () => {
    expect(START_BAR_TEXT.lines.length).toBeGreaterThan(FIRST_EVENING_GUESTS);
    for (const line of START_BAR_TEXT.lines) expect(line.trim().split(/\s+/).length).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
    expect(START_BAR_TEXT.card.title.toLowerCase()).toContain('first night');
    expect(START_BAR_TEXT.land.note).toContain('land behind the tavern');
    expect(START_BAR_TEXT.land.later.toLowerCase()).toContain('your own land'); // AU-7: the game says "Your land", never 'realm'
    expect(START_BAR_TEXT.land.later.toLowerCase()).not.toContain('realm');
    const all = JSON.stringify(START_BAR_TEXT).toLowerCase();
    expect(all).not.toMatch(/\binn\b/); // player-facing text says tavern
  });
});
