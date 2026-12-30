// SHOWCASES FOR VISITORS (19 Dec): a visitor sees what the host's curio shelf and best-catch plaque show, look only. The view carries the
// shelf ids and the plaque's ONE record; the client checks every id (unknown or wrong-kind ids = an empty slot) and builds a read-only view.
import { describe, expect, it } from 'vitest';
import { createRoom } from '../room.ts';
import { isShowableId, plaqueOf, visitShowcaseView } from '../showcase.ts';
import type { RoomView } from './protocol.ts';
import { roomFromView, viewShown, visitShowcases } from './visitRoom.ts';

function viewOf(items: RoomView['items']): RoomView {
  const r = createRoom(7, 'hotel', 1, 3);
  return {
    v: 1,
    owner: { name: 'Bee', look: { skin: 0, hair: 0, hairStyle: '', top: '', shirt: 0, bottoms: '', legs: 0, shoes: 0 } },
    room: { kind: r.kind, level: r.level, shape: r.shape, w: r.w, h: r.h, floorStyle: r.floorStyle, floorCells: {}, wallStyle: r.wallStyle, blocks: {}, plants: {} },
    items,
    stars: 1,
    savedAt: 1,
  };
}

const shelf = { uid: 11, typeId: 'curio_shelf', x: 96, y: 0, facing: 'down' as const, onItemUid: null };
const plaque = { uid: 12, typeId: 'best_catch_plaque', x: 200, y: 0, facing: 'down' as const, onItemUid: null };
const chair = { uid: 13, typeId: 'chair', x: 3 * 32 + 16, y: 4 * 32 + 32, facing: 'down' as const, onItemUid: null };

describe('showcases for visitors', () => {
  it('the shelf ids come along on the visited item; wrong-kind and unknown ids become empty slots, extra slots go', () => {
    const made = roomFromView(viewOf([{ ...shelf, shown: ['pearl', 'chair', 'no_such_thing', 'crystal'] }, chair]))!;
    expect(made.items.find((i) => i.uid === 11)!.shown).toEqual({ ids: ['pearl', null, null] });
    expect(made.items.find((i) => i.uid === 13)!.shown).toBeUndefined();
  });

  it('an older server (no shown) or an empty shelf gives no shown field; a chair with shown ids gets none', () => {
    expect(viewShown(shelf)).toBeUndefined();
    expect(viewShown({ ...shelf, shown: [null, null, null] })).toBeUndefined();
    expect(viewShown({ ...chair, shown: ['pearl'] })).toBeUndefined();
    expect(viewShown({ typeId: 'no_such_piece', shown: ['pearl'] })).toBeUndefined();
  });

  it('the plaque shows the host record it came with, never a record of the visitor', () => {
    const view = viewOf([{ ...plaque, shown: ['mudfin'], rec: { cm: 15, g: 0 } }, { ...shelf, shown: [null, 'crystal', null] }]);
    const made = roomFromView(view)!;
    const views = visitShowcases(view, made.items);
    const p = views.get(12)!;
    expect(p.visit).toBe(true);
    expect(p.choices).toEqual([]);
    expect(p.plaque).toMatchObject({ id: 'mudfin', cm: 15 });
    expect(p.plaque!.line.startsWith('15 cm')).toBe(true);
    expect(p.slots[0]).toMatchObject({ id: 'mudfin' });
    const s = views.get(11)!;
    expect(s.kind).toBe('items');
    expect(s.slots.map((x) => x?.id ?? null)).toEqual([null, 'crystal', null]);
  });

  it('a plaque without a sane record shows nothing (no record, zero, negative, not a number)', () => {
    for (const rec of [undefined, { cm: 0, g: 0 }, { cm: -3, g: 10 }, { cm: Number.NaN, g: 1 }]) {
      const view = viewOf([{ ...plaque, shown: ['mudfin'], rec }]);
      const v = visitShowcases(view, roomFromView(view)!.items).get(12)!;
      expect(v.plaque).toBeNull();
      expect(v.slots).toEqual([null]);
    }
  });

  it('a piece that is no showcase has no visit view', () => {
    expect(visitShowcaseView({ uid: 1, typeId: 'chair' })).toBeNull();
    const view = viewOf([chair]);
    expect(visitShowcases(view, roomFromView(view)!.items).size).toBe(0);
  });

  it('the plaque line is the same rule as the host sees (plaqueOf), and only known things are showable', () => {
    expect(plaqueOf('mudfin', { cm: 15, g: 0 })!.line.startsWith('15 cm')).toBe(true);
    expect(plaqueOf('no_fish', { cm: 15, g: 0 })).toBeNull();
    expect(isShowableId('items', 'pearl')).toBe(true);
    expect(isShowableId('items', 'chair')).toBe(false);
    expect(isShowableId('fish', 'mudfin')).toBe(true);
    expect(isShowableId('fish', 'pearl')).toBe(false);
  });
});

describe('aquariums and wall trophies for visitors (30 Dec)', () => {
  const tank = { uid: 21, typeId: 'fish_tank', x: 96, y: 160, facing: 'down' as const, onItemUid: null };
  const swimOf = (item: RoomView['items'][number]) => {
    const view = viewOf([item]);
    return visitShowcases(view, roomFromView(view)!.items).get(21);
  };
  it('the host\'s fish swim, checked: unknown kinds and bad lengths go, a length stays possible, never more than fit', () => {
    const v = swimOf({ ...tank, swim: [{ id: 'mudfin', cm: 9_999 }, { id: 'chair', cm: 5 }, { id: 'reed_minnow', cm: Number.NaN }, { id: 'reed_minnow', cm: 6 }] })!;
    expect(v.visit).toBe(true);
    expect(v.swim!.map((f) => [f.id, f.cm <= 18])).toEqual([['mudfin', true]]);
    expect(v.choices).toEqual([]);
  });
  it('an older server sends no fish: the two perch swim, never the visitor\'s own', () => {
    expect(swimOf(tank)!.swim!.map((f) => f.id)).toEqual(['pebble_perch', 'pebble_perch']);
  });
  it('a trophy shows the host\'s record', () => {
    expect(swimOf({ ...tank, typeId: 'bigcatch_mudfin', y: 0, rec: { cm: 18, g: 0 } })!.plaque).toMatchObject({ id: 'mudfin', cm: 18 });
  });
});
