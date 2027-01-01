import { expect, it, vi } from 'vitest';
import { Scene } from 'three';
import { footprintRect, type FurnitureItem } from '@pixel-hotel/shared';
import type { RoomView3d } from '../room/roomView.ts';
import { FeastCandles3d } from './feastCandles3d.ts';
import { TableCandles3d } from './tableCandles3d.ts';

it('1392 shows the ready table hint once after the guide ends without another order', () => {
  const scene = new Scene();
  const table: FurnitureItem = { uid: 1, typeId: 'table', ownerId: 1, roomId: 1, x: 320, y: 320, facing: 'down', onItemUid: null };
  const r = footprintRect(table);
  const at = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  const candles = new TableCandles3d(scene, { items: [table], centreOf: () => at } as unknown as RoomView3d);
  candles.setSeason(true);
  candles.sync();
  let guiding = true;
  const say = vi.fn();
  const feast = new FeastCandles3d({ scene, candles, say, quiet: () => guiding, walkTo: vi.fn(), raise: vi.fn() });
  feast.setSeason(true);
  feast.update(10, true);
  feast.served(at);
  feast.served(at);
  feast.update(15, true);
  expect(say).not.toHaveBeenCalled();
  guiding = false;
  feast.update(16, true);
  feast.update(17, true);
  expect(say).toHaveBeenCalledExactlyOnceWith('Three candles burn. Tap them to raise a toast.');
});
