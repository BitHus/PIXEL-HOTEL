import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, footprintRect, type FurnitureItem } from '@pixel-hotel/shared';
import { FeastCount, feastTableAt } from './feastCandles.ts';
import { FeastCandles3d } from './feastCandles3d.ts';
import { candleTables, SIDE_OUT, TableCandles3d } from './tableCandles3d.ts';
import type { RoomView3d } from '../room/roomView.ts';

const piece = (uid: number, typeId: string, x: number, y: number, onItemUid: number | null = null): FurnitureItem => ({ uid, typeId, ownerId: 1, roomId: 1, x, y, facing: 'down', onItemUid });
const table = piece(1, 'table', 320, 320);
const far = piece(2, 'table', 640, 320);

describe('Midwinter feast candles', () => {
  it('finds the table a guest sits at, never one for a bar guest', () => {
    const r = footprintRect(table);
    expect(feastTableAt({ x: r.x - BUILD_CELL / 2, y: r.y + r.h / 2 }, [table, far])).toBe(1);
    expect(feastTableAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, [table, far])).toBe(1);
    expect(feastTableAt({ x: r.x - BUILD_CELL * 3, y: r.y }, [table, far])).toBeNull();
    expect(feastTableAt({ x: 0, y: 0 }, [])).toBeNull();
  });
  it('two orders light the side candles once, a toast starts them again', () => {
    const c = new FeastCount();
    expect(c.of(1)).toBe(1);
    expect(c.serve(1)).toBe(false);
    expect(c.serve(1)).toBe(true);
    expect(c.serve(1)).toBe(false);
    expect(c.of(1)).toBe(3);
    expect(c.ready(2)).toBe(false);
    c.toasted(1);
    expect(c.of(1)).toBe(1);
  });
  it('a table that carries a vase keeps its middle free', () => {
    expect(candleTables([table, far, piece(3, 'vase', 640, 320, 2)]).map((t) => t.uid)).toEqual([1]);
  });

  const scene = () => {
    const items = [table];
    const sc = new THREE.Scene();
    const room = { items, centreOf: () => { const r = footprintRect(table); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; } } as unknown as RoomView3d;
    const candles = new TableCandles3d(sc, room);
    candles.setSeason(true);
    candles.sync();
    const said: string[] = [];
    let raised = 0;
    const feast = new FeastCandles3d({ scene: sc, candles, say: (t) => said.push(t), walkTo: (_u, then) => then(), raise: () => raised++ });
    const spot = candles.spot(1)!;
    const ray = new THREE.Raycaster(new THREE.Vector3(spot.x, spot.y + 5, spot.z), new THREE.Vector3(0, -1, 0));
    return { sc, candles, feast, ray, said, at: { x: spot.x * 32, y: spot.z * 32 }, raised: () => raised };
  };
  it('28 DEC: a table that moves takes the same shape along, no new one is built', () => {
    const items = [table];
    const sc = new THREE.Scene();
    const candles = new TableCandles3d(sc, { items, centreOf: () => ({ x: 0, y: 0 }) } as unknown as RoomView3d);
    candles.setSeason(true);
    const shapes = (): string[] => {
      const out: string[] = [];
      candles.sync();
      sc.traverse((o) => { if (o instanceof THREE.Mesh) out.push(o.geometry.uuid); });
      return out;
    };
    const first = shapes();
    expect(first.length).toBeGreaterThan(0);
    items[0] = { ...table, x: 400 };
    expect(shapes()).toEqual(first);
  });
  it('1 JAN: no candle line while the first-steps guide teaches; the candles still count', () => {
    const { sc, candles, at } = scene();
    const said: string[] = [];
    const feast = new FeastCandles3d({ scene: sc, candles, say: (x) => said.push(x), quiet: () => true, walkTo: (_u, then) => then(), raise: () => {} });
    feast.setSeason(true);
    feast.served(at);
    feast.served(at);
    expect(said).toEqual([]);
    expect(feast.count.of(1)).toBe(3);
  });
  it('a tap counts only when all three burn; the toast is drunk once; closing puts them out', () => {
    const s = scene();
    s.feast.setSeason(true);
    s.feast.served(s.at);
    s.feast.update(1, true);
    expect(s.said.at(-1)).toContain('2 of 3');
    expect(s.feast.tap(s.ray)).toBe(false);
    s.feast.served(s.at);
    s.feast.update(2, true);
    expect((s.sc.getObjectByName('midwinter-feast-flames') as THREE.InstancedMesh).count).toBe(2);
    expect(s.feast.claims(s.ray)).toBe(true);
    expect(s.feast.tap(s.ray)).toBe(true);
    expect(s.raised()).toBe(1);
    expect(s.feast.tap(s.ray)).toBe(false); // drunk: the tap is the room's again
    s.feast.update(10, true);
    expect(s.feast.count.of(1)).toBe(1);
    s.feast.served(s.at);
    s.feast.update(11, false);
    expect(s.feast.count.of(1)).toBe(1);
    s.feast.setVisible(false);
  });
  it('outside the season nothing happens', () => {
    const s = scene();
    for (let i = 0; i < 3; i++) s.feast.served(s.at);
    s.feast.update(1, true);
    expect(s.feast.count.of(1)).toBe(1);
    expect(s.feast.claims(s.ray)).toBe(false);
  });
  it('a table with a candle of its own gets only the side ones', () => {
    const inMiddle = (typeId: string): boolean => {
      const t = piece(1, typeId, 320, 320);
      const sc = new THREE.Scene();
      const r = footprintRect(t);
      const c = new TableCandles3d(sc, { items: [t], centreOf: () => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }) } as unknown as RoomView3d);
      c.setSeason(true);
      c.sync();
      const at = c.spot(1)!;
      let hit = false;
      sc.traverse((o) => {
        const pos = o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).attributes.position : undefined;
        const v = new THREE.Vector3();
        o.updateWorldMatrix(true, false);
        for (let i = 0; pos && i < pos.count; i++) if (v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(o.matrixWorld).setY(at.y).distanceTo(at) < 0.12) hit = true;
      });
      return hit;
    };
    expect(['table', 'round_table'].some(inMiddle)).toBe(false);
    expect(inMiddle('trestle_table')).toBe(true);
  });
  it('the side candles stand across the short side, clear of the plates', () => {
    const s = scene();
    const c = s.candles.spot(1)!;
    const side = s.candles.sideSpot(1, 0)!;
    const r = footprintRect(table);
    expect(Math.abs(r.w >= r.h ? side.z - c.z : side.x - c.x)).toBeCloseTo(SIDE_OUT);
  });
});
