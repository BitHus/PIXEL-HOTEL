import { describe, expect, it } from 'vitest';
import { buildHub, createRoom, hubBack, hubLeaves, hubResolve, shopGoods } from '@pixel-hotel/shared';
import { shopRoomFilter } from './shopRoomFilter.ts';

const goods = shopGoods();
const hotel = createRoom(1, 'hotel', 1, 1);
const shop = createRoom(2, 'shop', 1, 1);
const furniture = ['furniture'];

describe('shopRoomFilter', () => {
  it('keeps the full catalog outside Furniture and in public or unbuildable rooms', () => {
    for (const path of [[], ['first_buys'], ['packs']]) {
      expect(shopRoomFilter(goods, hotel, path, true)).toEqual({ available: false, goods });
    }
    for (const room of [null, { ...hotel, id: -1 }, { ...hotel, kind: 'lakeside' as const }]) {
      expect(shopRoomFilter(goods, room, furniture, true)).toEqual({ available: false, goods });
    }
    expect(shopRoomFilter(goods, hotel, furniture, false)).toEqual({ available: true, goods });
  });

  it('keeps compatible pieces and recalculates the total from the visible leaves', () => {
    const stove = goods.find(g => g.key === 'furniture:stove')!;
    const chair = goods.find(g => g.key === 'furniture:chair')!;
    const filtered = shopRoomFilter(goods, hotel, furniture, true).goods;
    expect(filtered).not.toContain(stove);
    expect(filtered).toContain(chair);
    expect(shopRoomFilter(goods, shop, furniture, true).goods).toContain(stove);
    const group = hubResolve(buildHub(filtered), furniture)[0]!;
    const visible = hubLeaves([group]).flatMap(tile => tile.goods);
    expect(group.count).toBe(visible.length);
    expect(visible).toContain(chair);
    expect(visible).not.toContain(stove);
  });

  it('falls back to Furniture when the selected category vanishes, then backs up to the root', () => {
    const path = ['furniture', 'farm'];
    expect(hubResolve(buildHub(goods), path)).toHaveLength(2);
    const filtered = shopRoomFilter(goods, shop, path, true).goods;
    const current = hubResolve(buildHub(filtered), path).map(tile => tile.id);
    expect(current).toEqual(furniture);
    expect(hubBack(current, false)).toEqual({ t: 'up', path: [] });
  });
});
