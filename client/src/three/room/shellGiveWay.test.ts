// T13C-1 (tester 13 Dec C): the free room shell gives way to the player's wall items. The kitchen hearth and the cellar's ribs, casks and
// niches are fixed parts that cannot fold like the shelves, so the world is laid out round the wall items and rebuilt when one changes
// that plan. The player's item is never moved or refused. Headless: a no-op canvas, geometry only.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, OPENING_BEFORE_22DEC, createRoom, type FurnitureItem } from '@pixel-hotel/shared';
import { openAnnexStart } from '../../../../shared/src/tavernTest.ts';
import { RoomView3d } from './roomView.ts';
import { HEARTH_SPILL } from './shell/kitchenShell.ts';
import { RIB_W } from './shell/cellarShell.ts';
import type { ShellPlan } from '../world.ts';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

function wallItem(uid: number, typeId: string, roomId: number, x: number): FurnitureItem {
  return { uid, typeId, ownerId: 1, roomId, x, y: 0, facing: 'down', onItemUid: null };
}

function boxOf(view: RoomView3d, uid: number): THREE.Box3 {
  const m = view.model(uid)!;
  view.group.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(m, true);
}

const planOf = (view: RoomView3d): ShellPlan => JSON.parse(view.world.shellKey!) as ShellPlan;

describe('T13C-1 the room shell gives way to wall items', { timeout: 30_000 }, () => {
  it('a banner, sign or lantern hung where the kitchen hearth stands: the hearth moves off it (or goes), the item stays put', () => {
    const state = openAnnexStart(); // the open-annex tavern the tester saw (KITCHEN APART moved the new game's kitchen into its own room)
    const room = state.rooms.find((r) => r.id === state.player.shopRoomId)!;
    const view = new RoomView3d(new THREE.Scene(), room, state.items);
    const before = planOf(view).kitchen!.hearth;
    expect(before.length).toBe(3);
    // The tester's spots (placeItem gave x 144 / 192 / 224, y 0 on the kitchen back wall).
    for (const [typeId, x] of [['banner', 144], ['sign', 192], ['market_lantern_sign', 224], ['banner', 128 + 16], ['banner', 224 - 16]] as const) {
      const first = view.world;
      const item = wallItem(90_001, typeId, room.id, x);
      view.setItems([...state.items, item]);
      const b = boxOf(view, item.uid);
      // The item hangs on the kitchen's north wall over the old hearth (the bug's precondition)...
      expect(b.min.x < before[2]! + 1 + HEARTH_SPILL && b.max.x > before[0]! - HEARTH_SPILL, `${typeId} ${x} over the old hearth`).toBe(true);
      // ...the world was rebuilt and the hearth (mantel included) is clear of it now.
      expect(view.world, `${typeId} ${x} rebuilt`).not.toBe(first);
      const now = planOf(view).kitchen!.hearth;
      if (now.length) expect(b.min.x >= now[2]! + 1 + HEARTH_SPILL - 1e-6 || b.max.x <= now[0]! - HEARTH_SPILL + 1e-6, `${typeId} ${x} hearth ${now}`).toBe(true);
      // The item is where the player put it.
      expect(view.items.find((i) => i.uid === item.uid)!.x).toBe(x);
      view.setItems(state.items);
      expect(planOf(view).kitchen!.hearth, 'the hearth comes back when the item goes').toEqual(before);
    }
  });

  it('folds the complete back-bar lamp behind the winter sprigs and restores it when they move', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC);
    const room = s.rooms.find(r => r.id === s.player.shopRoomId)!;
    const view = new RoomView3d(new THREE.Scene(), room, s.items);
    const sprigs = { ...wallItem(90_009, 'midwinter_pine_sprigs', room.id, 240), y: 192 };
    const lamp = new THREE.Box3(new THREE.Vector3(7.385, 1.205, 6.12), new THREE.Vector3(7.615, 1.685, 6.36));
    function lampVertices() {
      let count = 0;
      const v = new THREE.Vector3();
      view.group.updateMatrixWorld(true);
      view.world.group.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          if (lamp.containsPoint(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld))) count++;
        }
      });
      return count;
    }
    const before = lampVertices();
    expect(before).toBeGreaterThan(0);
    view.setItems([...s.items, sprigs]);
    expect(boxOf(view, sprigs.uid).intersectsBox(lamp)).toBe(true);
    expect(lampVertices()).toBe(0);
    view.setItems([...s.items, { ...sprigs, x: 208 }]);
    expect(lampVertices()).toBe(before);
  });

  it('a wall item elsewhere does not rebuild the building', () => {
    const state = createNewPlayer(OPENING_BEFORE_22DEC);
    const room = state.rooms.find((r) => r.id === state.player.shopRoomId)!;
    const view = new RoomView3d(new THREE.Scene(), room, state.items);
    const first = view.world;
    // The tavern's own back wall, far east of the kitchen annex.
    view.setItems([...state.items, wallItem(90_002, 'banner', room.id, room.w - 48)]);
    expect(view.world).toBe(first);
  });

  it('the cellar: no rib, arch bay, cask or niche is built across a wall item (curio shelf, torch, banner along the back wall)', () => {
    const cellar = createRoom(77, 'cellar', 2, 1);
    const view = new RoomView3d(new THREE.Scene(), cellar, []);
    const bare = planOf(view).cellar!;
    expect(bare.ribs.some((r) => r.wall === 'north')).toBe(true);
    let moved = 0;
    for (let x = 16; x <= cellar.w - 16; x += 16) {
      for (const typeId of ['curio_shelf', 'wall_torch', 'kings_banner']) {
        const item = wallItem(90_003, typeId, cellar.id, x);
        view.setItems([item]);
        const m = view.model(item.uid);
        if (!m) continue;
        const b = boxOf(view, item.uid);
        if (b.min.z > 0.5) continue; // not on the back wall
        const lay = planOf(view).cellar!;
        if (JSON.stringify(lay) !== JSON.stringify(bare)) moved++;
        for (const r of lay.ribs.filter((q) => q.wall === 'north')) {
          const half = (RIB_W + 0.1) / 2;
          expect(r.at + half <= b.min.x + 1e-6 || r.at - half >= b.max.x - 1e-6, `${typeId} ${x}: rib at ${r.at} vs ${b.min.x}..${b.max.x}`).toBe(true);
        }
        for (const bay of lay.bays.filter((q) => q.wall === 'north' && q.use !== 'plain')) {
          // a used bay's props stay inside the ribs; the ribs are clear, so a used bay never spans the item
          expect(bay.b <= b.min.x + 1e-6 || bay.a >= b.max.x - 1e-6, `${typeId} ${x}: ${bay.use} ${bay.a}..${bay.b}`).toBe(true);
        }
      }
    }
    expect(moved).toBeGreaterThan(0);
    view.setItems([]);
    expect(planOf(view).cellar).toEqual(bare);
  }, 90_000); // SAVE 92: a wider wall, so a third more buildings; the pc may be busy
});
