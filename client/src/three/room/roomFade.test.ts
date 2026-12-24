// REVIEW 2 DEC M3: the furniture fade of RoomView3d: a stable set costs no rebuild, a change re-merges only the tall batch, at most twice
// a second, with hysteresis; the working bar pieces stay solid while the avatar is behind the bar.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRoom, staffZones, type FurnitureItem } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { FADE_REBUILD_MS, fadeWanted } from '../core/occlusion.ts';
import { RoomView3d } from './roomView.ts';

// The building paints a few canvas textures; in node a do-nothing canvas is enough (nothing is drawn or uploaded here).
const ctx: unknown = new Proxy({}, { get: (_t, p) => (p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 })), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });

const item = (uid: number, typeId: string, x: number, y: number): FurnitureItem => ({ uid, typeId, ownerId: 1, roomId: 1, x, y, facing: 'down', onItemUid: null });
const g = { x: 0, z: 1 }; // the camera on the +z side (the first view's ground direction, roughly)

function setup(items: FurnitureItem[], kind: 'shop' | 'hotel' = 'shop') {
  const room = createRoom(1, kind, 1, 1);
  const view = new RoomView3d(new THREE.Scene(), room, items);
  const tall = vi.spyOn(view as never as { rebuildTall(): void }, 'rebuildTall');
  return { view, tall };
}

/** The avatar 1.2 units behind (smaller z) the piece's footprint centre. */
const behind = (view: RoomView3d, uid: number) => {
  const p = view.model(uid)!.position;
  return { x: p.x, z: p.z - 1.2 };
};

describe('RoomView3d.fadeBlockers', () => {
  it('a piece in front fades once; standing still and walking a little behind it rebuild nothing more', () => {
    const { view, tall } = setup([item(1, 'bookshelf', 160, 160)]);
    const a = behind(view, 1);
    view.fadeBlockers(a, g, 1000);
    expect(view.fadingUids.has(1)).toBe(true);
    expect(tall).toHaveBeenCalledTimes(1);
    for (let t = 1016; t < 3000; t += 16) view.fadeBlockers({ x: a.x + (t % 64) / 10000, z: a.z }, g, t);
    expect(tall).toHaveBeenCalledTimes(1);
  });

  it('CELLAR 24 DEC: a keg rack in front stays whole, its heads with it, and the doll shows through instead', () => {
    const { view, tall } = setup([item(1, 'keg_rack', 160, 160)]);
    const a = behind(view, 1);
    expect(view.avatarBehind).toBe(false);
    view.fadeBlockers(a, g, 1000);
    expect(view.avatarBehind).toBe(true);
    expect(tall).not.toHaveBeenCalled();
    view.fadeBlockers({ x: a.x + 5, z: a.z }, g, 1016); // no rebuild, so no waiting either
    expect(view.avatarBehind).toBe(false);
  });

  it('a set that flips back and forth changes at most once per FADE_REBUILD_MS (<= 2 rebuilds a second)', () => {
    const { view, tall } = setup([item(1, 'bookshelf', 160, 160)]);
    const a = behind(view, 1);
    const away = { x: a.x + 5, z: a.z };
    for (let t = 0; t < 1000; t += 16) view.fadeBlockers(Math.floor(t / 48) % 2 ? a : away, g, t);
    expect(tall.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('a change found too soon still lands once its slot opens, even when the avatar then stands still', () => {
    const { view } = setup([item(1, 'bookshelf', 160, 160)]);
    const a = behind(view, 1);
    view.fadeBlockers(a, g, 0); // faded
    view.fadeBlockers({ x: a.x + 5, z: a.z }, g, 100); // walked away: too soon
    expect(view.fadingUids.has(1)).toBe(true);
    view.fadeBlockers({ x: a.x + 5, z: a.z }, g, FADE_REBUILD_MS + 1); // standing still
    expect(view.fadingUids.has(1)).toBe(false);
  });

  it('the tap stand on the bar stays solid while the avatar stands behind the bar (staff zone); elsewhere the same line fades it', () => {
    const bar = item(2, 'bar', 160, 192);
    const stand = { ...item(3, 'tap_stand', 160, 192), onItemUid: 2 };
    const { view } = setup([bar, stand]);
    const zone = staffZones([bar], 1)[0]!;
    const inZone = { x: (zone.x + zone.w / 2) / U, z: (zone.y + zone.h / 2) / U };
    // The camera on the guests' side of the bar, seen from the staff spot.
    const p = view.model(3)!.position;
    const d = Math.hypot(p.x - inZone.x, p.z - inZone.z);
    const toBar = { x: (p.x - inZone.x) / d, z: (p.z - inZone.z) / d };
    const box = new THREE.Box3().setFromObject(view.model(3)!);
    const b = { minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z };
    // The pure test says the stand blocks this line of sight ...
    expect(fadeWanted(false, b, inZone, toBar)).toBe(true);
    // ... but in the tavern, from the staff spot (and the kitchen annex behind it), it stays solid.
    view.fadeBlockers(inZone, toBar, 0);
    expect(view.fadingUids.has(3)).toBe(false);
    // The same pieces in a room with no bar staff zone (a hotel room): the same line fades it.
    const hotel = setup([bar, stand], 'hotel').view;
    hotel.fadeBlockers(inZone, toBar, 0);
    expect(hotel.fadingUids.has(3)).toBe(true);
  });
});

describe('TABLE FADE FIX (4 Dec): the tavern table never goes see-through when the camera turns', () => {
  it('avatar around the 2 x 1 table, yaw 0..355 in 5 degree steps: it never fades (its candle does not count); a bookshelf still does', () => {
    const { view } = setup([item(1, 'table', 160, 160), item(2, 'bookshelf', 320, 320)]);
    const p = view.model(1)!.position;
    let t = 0;
    for (const off of [{ x: 0, z: -0.9 }, { x: 1.4, z: 0 }, { x: -1.3, z: 0.2 }, { x: 0.5, z: 0.85 }]) {
      for (let deg = 0; deg < 360; deg += 5) {
        const r = (deg * Math.PI) / 180;
        t += FADE_REBUILD_MS + 1;
        view.fadeBlockers({ x: p.x + off.x, z: p.z + off.z }, { x: Math.sin(r), z: Math.cos(r) }, t);
        expect(view.fadingUids.has(1)).toBe(false);
      }
    }
    view.fadeBlockers(behind(view, 2), g, t + FADE_REBUILD_MS + 1);
    expect(view.fadingUids.has(2)).toBe(true);
  });
});
