import { describe, expect, it } from 'vitest';
import { BUILD_CELL, PLACE_SLIDE_MAX_CELLS } from './config.ts';
import { footprintRect, getFurnitureType } from './furniture.ts';
import { createNewPlayer } from './newPlayer.ts';
import { nextCopySpot, slideGhost } from './placeNearest.ts';
import { footprintCenter, planGhost, startNewPlacing } from './placing.ts';
import { doorZoneRect, rectsOverlap } from './room.ts';
import type { FurnitureItem } from './types.ts';

// D21 (IDEAS E3 + E14): the slide and the copy spot only ever pick spots the placing rules accept.
const s = createNewPlayer();
const tavern = s.rooms.find((r) => r.kind === 'shop')!;
const items = s.items.filter((i) => i.roomId === tavern.id);
const door = doorZoneRect(tavern);
const at = (typeId: string, x: number, y: number) => startNewPlacing(typeId, { x, y }, null);

describe('slideGhost (E14)', () => {
  it('a ghost that fits stays where it was aimed', () => {
    for (let x = 16; x < tavern.w; x += 32)
      for (let y = 16; y < tavern.h; y += 32) {
        const g = at('bench', x, y);
        if (!planGhost(tavern, items, g).ok) continue;
        const r = slideGhost(tavern, items, g)!;
        expect(r.slid).toBe(false);
        expect(r.center).toEqual(g.center);
        return;
      }
    throw new Error('no free spot for a bench in the start tavern');
  });

  it('every slid spot fits by the placing rules, keeps off the door zone and stays within the max cells', () => {
    let slid = 0;
    for (const typeId of ['bench', 'bar_stool', 'table']) {
      const type = getFurnitureType(typeId);
      for (let x = -48; x < tavern.w + 48; x += 24)
        for (let y = -48; y < tavern.h + 48; y += 24) {
          const g = at(typeId, x, y);
          const r = slideGhost(tavern, items, g);
          if (!r) continue;
          expect(r.plan.ok).toBe(true);
          expect(planGhost(tavern, items, { ...g, center: r.center }).ok).toBe(true);
          if (!type.wall && r.plan.onItemUid === null) expect(rectsOverlap(footprintRect(r.plan, type), door)).toBe(false);
          expect(Math.abs(r.center.x - x)).toBeLessThanOrEqual(PLACE_SLIDE_MAX_CELLS * BUILD_CELL);
          expect(Math.abs(r.center.y - y)).toBeLessThanOrEqual(PLACE_SLIDE_MAX_CELLS * BUILD_CELL);
          if (r.slid) slid++;
        }
    }
    expect(slid).toBeGreaterThan(0);
  });

  it('a ghost aimed on a placed blocker slides off it to the nearest free spot', () => {
    const blocker = items.find((i) => getFurnitureType(i.typeId).blocks && !getFurnitureType(i.typeId).wall && i.onItemUid === null)!;
    const c = footprintCenter(blocker, blocker.typeId);
    const g = at('bar_stool', c.x, c.y);
    expect(planGhost(tavern, items, g).ok).toBe(false);
    const r = slideGhost(tavern, items, g);
    expect(r).not.toBeNull();
    expect(r!.slid).toBe(true);
    const fp = footprintRect(r!.plan, getFurnitureType('bar_stool'));
    expect(rectsOverlap(fp, footprintRect(blocker, getFurnitureType(blocker.typeId)))).toBe(false);
  });

  it('a ghost aimed in the door zone never slides into it', () => {
    const g = at('bar_stool', door.x + door.w / 2, door.y + door.h / 2);
    expect(planGhost(tavern, items, g).ok).toBe(false);
    const r = slideGhost(tavern, items, g);
    if (r) expect(rectsOverlap(footprintRect(r.plan, getFurnitureType('bar_stool')), door)).toBe(false);
  });

  it('far outside the room nothing is near: null (the ghost stays red); max 0 never slides', () => {
    expect(slideGhost(tavern, items, at('bench', -400, -400))).toBeNull();
    const blocker = items.find((i) => getFurnitureType(i.typeId).blocks && !getFurnitureType(i.typeId).wall && i.onItemUid === null)!;
    const c = footprintCenter(blocker, blocker.typeId);
    expect(slideGhost(tavern, items, at('bar_stool', c.x, c.y), true, 0)).toBeNull();
  });
});

describe('nextCopySpot (E3 Another one)', () => {
  it('the next copy goes right beside the last one, same facing, and fits', () => {
    let tried = 0;
    for (let x = 48; x < tavern.w; x += 32)
      for (let y = 48; y < tavern.h; y += 32) {
        const g = { ...at('bench', x, y), facing: 'right' as const };
        const p = planGhost(tavern, items, g);
        if (!p.ok || p.onItemUid !== null) continue;
        const last: FurnitureItem = { uid: 9000, typeId: 'bench', ownerId: 1, roomId: tavern.id, x: p.x, y: p.y, facing: p.facing, onItemUid: null };
        const all = [...items, last];
        const next = nextCopySpot(tavern, all, last);
        if (!next) continue;
        tried++;
        expect(next.facing).toBe('right');
        expect(next.typeId).toBe('bench');
        expect(next.uid).toBeNull();
        const np = planGhost(tavern, all, next);
        expect(np.ok).toBe(true);
        expect(rectsOverlap(footprintRect(np, getFurnitureType('bench')), footprintRect(last, getFurnitureType('bench')))).toBe(false);
      }
    expect(tried).toBeGreaterThan(3);
  });

  it('prefers the spot on the right when it is free', () => {
    const type = getFurnitureType('bar_stool');
    for (let x = 48; x < tavern.w - 64; x += 32)
      for (let y = 48; y < tavern.h; y += 32) {
        const p = planGhost(tavern, items, at('bar_stool', x, y));
        const right = planGhost(tavern, items, at('bar_stool', x + type.w, y));
        if (!p.ok || !right.ok || p.onItemUid !== null || right.onItemUid !== null) continue;
        const last: FurnitureItem = { uid: 9001, typeId: 'bar_stool', ownerId: 1, roomId: tavern.id, x: p.x, y: p.y, facing: p.facing, onItemUid: null };
        const next = nextCopySpot(tavern, [...items, last], last)!;
        const np = planGhost(tavern, [...items, last], next);
        expect(np.x).toBe(p.x + type.w);
        expect(np.y).toBe(p.y);
        return;
      }
    throw new Error('no two free cells side by side');
  });

  it('a back-wall piece copies along its wall', () => {
    const banner = items.find((i) => getFurnitureType(i.typeId).wall && !i.wallSide);
    const g = banner ? null : at('banner', tavern.w / 2, 0);
    const p = g ? planGhost(tavern, items, g) : null;
    const last: FurnitureItem = banner ?? { uid: 9002, typeId: 'banner', ownerId: 1, roomId: tavern.id, x: p!.x, y: p!.y, facing: p!.facing, onItemUid: null };
    const all = banner ? items : [...items, last];
    const next = nextCopySpot(tavern, all, last);
    if (!next) return; // a full wall: nothing to copy to
    const np = planGhost(tavern, all, next);
    expect(np.ok).toBe(true);
    expect(np.y).toBe(last.y);
  });
});
