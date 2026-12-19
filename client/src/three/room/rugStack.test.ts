import { createRoom, footprintRect, getFurnitureType, poseAtCell, type Facing, type FurnitureItem } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { furnitureModel } from '../models.ts';
import { isRugType, RUG_GAP, RUG_THICK_MAX, rugLifts } from './rugStack.ts';

const room = createRoom(1, 'hotel', 1, 1);
let uid = 1;
function at(typeId: string, col: number, row: number, roomId = room.id, facing: Facing = 'down'): FurnitureItem {
  const p = poseAtCell(getFurnitureType(typeId), facing, col, row);
  return { uid: uid++, typeId, ownerId: 1, roomId, x: p.x, y: p.y, facing, onItemUid: null };
}
const thick = (): number => 0.034;

describe('rugStack (RUG STACK 19 DEC)', () => {
  it('knows the rug types and nothing else', () => {
    for (const id of ['rug', 'shop_rug', 'swirl_rug', 'thatch_rug', 'rug_runner', 'patchwork_rug']) expect(isRugType(id)).toBe(true);
    for (const id of ['sofa', 'stair_runner', 'pet_basket', 'stage_boards', 'drugget']) expect(isRugType(id)).toBe(false);
  });

  it('leaves rugs apart flat on the floor', () => {
    expect(rugLifts([at('rug', 1, 1), at('rug', 6, 1)], room.id, thick).size).toBe(0);
  });

  it('lifts the newer of two overlapping rugs onto the older one, with a hair of air', () => {
    const a = at('rug', 4, 4);
    const b = at('patchwork_rug', 6, 5);
    const lifts = rugLifts([b, a], room.id, thick);
    expect(lifts.has(a.uid)).toBe(false);
    expect(lifts.get(b.uid)).toBeCloseTo(0.034 + RUG_GAP);
  });

  it('stacks a third rug on the highest one under it', () => {
    const a = at('rug', 4, 4);
    const b = at('swirl_rug', 6, 5);
    const c = at('rug_runner', 7, 4); // over both
    const lifts = rugLifts([a, b, c], room.id, thick);
    expect(lifts.get(c.uid)).toBeCloseTo(2 * (0.034 + RUG_GAP));
  });

  it('ignores furniture, riders, other rooms and caps a wild model height', () => {
    const a = at('rug', 4, 4);
    const sofa = at('sofa', 4, 4);
    const other = at('rug', 4, 4, 99);
    const b = at('rug', 5, 4);
    const lifts = rugLifts([a, sofa, other, b], room.id, () => 5);
    expect(lifts.has(sofa.uid)).toBe(false);
    expect(lifts.has(other.uid)).toBe(false);
    expect(lifts.get(b.uid)).toBeCloseTo(RUG_THICK_MAX + RUG_GAP);
  });

  it('two real overlapping rug models: flat on the floor their tops share a height, lifted the newer one lies wholly above the older', () => {
    const a = at('rug', 4, 4);
    const b = at('shop_rug', 5, 5);
    const boxes = (lifts: Map<number, number>): THREE.Box3[] =>
      [a, b].map((it) => {
        const t = getFurnitureType(it.typeId);
        const r = footprintRect(it, t);
        const m = furnitureModel(it.typeId, t.w, t.d);
        m.position.set((r.x + r.w / 2) / 32, lifts.get(it.uid) ?? 0, (r.y + r.h / 2) / 32);
        m.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(m);
      });
    const thickOf = (id: string): number => new THREE.Box3().setFromObject(furnitureModel(id, getFurnitureType(id).w, getFurnitureType(id).d)).max.y;
    const [fa, fb] = boxes(new Map());
    expect(fa!.intersectsBox(fb!)).toBe(true); // both lie in the same thin slab: their faces fight
    const [la, lb] = boxes(rugLifts([a, b], room.id, thickOf));
    expect(lb!.min.y).toBeGreaterThan(la!.max.y);
    expect(lb!.min.y - la!.max.y).toBeLessThan(0.01); // only a hair of air: it still lies on the rug
  });
});
