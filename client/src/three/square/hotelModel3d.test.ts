// THE GRAND HOTEL from its file: its triangles, that it stands round the door of the data without shutting it or running through the gate tower, and
// that exactly the right piece of it is drawn.
import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SQUARE_HOTEL_DOOR, TOWN } from '@pixel-hotel/shared';
import { DRUM } from './castleFront3d.ts';
import { buildHotelModel, HOTEL } from './hotelModel3d.ts';
import { readHotel } from './hotelModel.testkit.ts';
import { windowCamera } from './squareQuadrants.ts';

const doorX = SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2;
const gateX = TOWN.exits.find((e) => e.id === 'north')!.col;
const tris = (m: THREE.Mesh): number => (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;

async function hotel(): Promise<{ model: ReturnType<typeof buildHotelModel>; of(n: string): THREE.Mesh; shown(): string[] }> {
  const group = new THREE.Group();
  const model = buildHotelModel(group, { doorX, snow: null }, () => {});
  expect(group.getObjectByName('hotel-stand-in')).toBeDefined(); // no hole beside the gate while the file is on its way
  model.arrive(await readHotel());
  expect(group.getObjectByName('hotel-stand-in')).toBeUndefined();
  const all = group.children as THREE.Mesh[];
  return { model, of: (n) => group.getObjectByName(n) as THREE.Mesh, shown: () => all.filter((m) => m.visible).map((m) => m.name) };
}

describe('the Grand Hotel model', () => {
  it('stays inside its own budget', async () => {
    const { of } = await hotel();
    const [house, small, foot] = ['hotel-house', 'hotel-house-small', 'hotel-foot'].map((n) => tris(of(n))) as [number, number, number];
    console.info('hotel tris', { house, small, foot });
    expect(house).toBeLessThan(2_250);
    expect(small).toBeLessThan(850);
    expect(foot).toBeLessThan(1_000);
    expect(statSync(new URL('../../assets/models/hotel.glb', import.meta.url)).size).toBeLessThan(800_000);
  });

  it('stands round the door of the data: free to walk in, its wall inside the gate tower', async () => {
    const { of } = await hotel();
    const g = of('hotel-house').geometry;
    const box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.x).toBeCloseTo(doorX - HOTEL.left, 0);
    expect(box.max.x).toBeLessThan(gateX - DRUM.off); // not out on the other side of the tower
    expect(box.max.x).toBeGreaterThan(gateX - DRUM.off - DRUM.r);
    expect(box.max.z).toBeLessThan(1.15); // nothing past the first row
    // Nothing lower than a doll stands in the doorway or on the way to it.
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0.1 && pos.getY(i) < 1.5 && pos.getZ(i) > HOTEL.front) expect(Math.abs(pos.getX(i) - doorX)).toBeGreaterThan(0.45);
    }
  });

  it('draws the house, its light twin on a phone that is zoomed out, or only its foot while it is sunk', async () => {
    const { model, of, shown } = await hotel();
    const at = (zoom: number, aspect: number): string[] => {
      for (const n of ['hotel-house', 'hotel-house-small', 'hotel-foot']) of(n).visible = true; // the box cull shows what the camera could see
      model.afterCull(windowCamera({ x: 19, z: 5 }, 0, zoom, aspect));
      return shown();
    };
    expect(at(1, 360 / 780)).toEqual(['hotel-house']);
    expect(at(0.54, 360 / 780)).toEqual(['hotel-house-small']);
    expect(at(0.54, 16 / 9)).toEqual(['hotel-house']);
    // The side that looks away is left out, and the other half of the turn leaves out the other side.
    const whole = tris(of('hotel-house')) * 3;
    const drawnAt = (yaw: number): { start: number; count: number } => (model.afterCull(windowCamera({ x: 19, z: 5 }, yaw, 1, 1)), { ...of('hotel-house').geometry.drawRange });
    const [a, front, b] = [drawnAt(-Math.PI / 4), drawnAt(0), drawnAt(Math.PI / 4)];
    expect(front).toEqual({ start: 0, count: whole });
    for (const r of [a, b]) expect(r.count).toBeLessThan(whole * 0.95);
    expect(Math.min(a.start, b.start)).toBe(0);
    expect(Math.max(a.start + a.count, b.start + b.count)).toBe(whole);
    console.info('hotel drawn', a, front, b);
    model.sink(0.5);
    expect(at(1, 360 / 780)).toEqual(['hotel-house', 'hotel-foot']);
    model.sink(0);
    expect(at(1, 360 / 780)).toEqual(['hotel-foot']);
    model.sink(1);
    expect(at(1, 360 / 780)).toEqual(['hotel-house']);
  });
});
