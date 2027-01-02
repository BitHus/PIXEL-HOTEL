import { createHash } from 'node:crypto';
import { fishCharmParts } from './fishCharms3d.ts';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CATCH_TYPES } from '@pixel-hotel/shared';
import { buildFish3d } from '../game/catchShow3d.ts';
import { FISH_DIR, putAllFish, readFish } from './fishModels.testkit.ts';
import { FISH_LONG, FISH_MODEL_IDS, fishLate, fishModel } from './fishModels3d.ts';
import { mergedFishMesh } from './fishShowMerge.ts';

const FISH = CATCH_TYPES.filter((c) => c.kind === 'fish').map((c) => c.id);

describe('the fish models', () => {
  it('every species has its file, no file is left over, and nothing is loaded by itself', () => {
    expect([...FISH_MODEL_IDS].sort()).toEqual([...FISH].sort());
    for (const id of FISH) expect(fishLate(id), id).toBe(true);
    expect(fishLate('old_boot')).toBe(false);
  });
  it('until its file is in, a fish stands in', () => {
    expect(new THREE.Box3().setFromObject(buildFish3d('mudfin', [])).isEmpty()).toBe(false);
  });
  it('a file is light: at most 1700 triangles and 70 KB', () => {
    for (const id of FISH) {
      expect(readFish(id).getIndex()!.count / 3, id).toBeLessThanOrEqual(1700);
      expect(fs.statSync(path.join(FISH_DIR, `${id}.glb`)).size, id).toBeLessThan(70_000);
    }
  });
});

describe('in the game', () => {
  beforeAll(putAllFish);
  // Reference buffers from claude/bundel-30dec. The untextured variants have
  // sculpted eyes. Only the loaded model wears the painted sunglasses.
  it('keeps Big tipper lighting and both untextured drawings intact', () => {
    const normals = fishModel('big_tipper')!.geo.getAttribute('normal').array;
    expect(createHash('sha256').update(normals).digest('hex')).toBe('7405244a24b81b9b7b04ec0b4284747ba64829cd30291cdb610aa6d1abf53b58');
    const drawing = (bold: boolean) => {
      const g = fishCharmParts('big_tipper', undefined, bold).parts[0]!.geo;
      const hash = createHash('sha256');
      for (const name of ['position', 'color', 'normal']) hash.update(g.getAttribute(name).array);
      g.dispose();
      return hash.digest('hex');
    };
    expect(drawing(false)).toBe('0639c36dc476334ca7e592d5dea619dd6967601029795f72b1ab9a05858d50a0');
    expect(drawing(true)).toBe('5a02f14eb71030fea53edfeca99917015a23473c423d58effa7cd117f300a8f6');
  });
  /** The light a flank gets (sun + sky), over all triangles that look to that side. */
  const flank = (id: string, side: 1 | -1): number => {
    const { geo } = fishModel(id)!;
    const [p, n, ix] = [geo.getAttribute('position'), geo.getAttribute('normal'), geo.getIndex()!];
    const sun = new THREE.Vector3(0.45, 0.75, 0.48).normalize();
    const [a, b, c, m] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let [sum, all] = [0, 0];
    for (let i = 0; i < ix.count; i += 3) {
      const area = b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a.fromBufferAttribute(p, ix.getX(i))).cross(c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a)).z * side;
      if (area <= 0) continue; // seen from this side only
      all += area;
      sum += area * (0.4 + 0.6 * Math.max(0, m.fromBufferAttribute(n, ix.getX(i)).dot(sun)));
    }
    return sum / all;
  };
  it('one length, head to -x (the deep end), the same on both sides in shape, picture and light', () => {
    for (const id of FISH) {
      const { geo } = fishModel(id)!;
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox!;
      expect(max.x - min.x, id).toBeCloseTo(FISH_LONG, 1);
      expect(Math.abs(max.z + min.z), id).toBeLessThan(0.01);
      const [p, uv] = [geo.getAttribute('position'), geo.getAttribute('uv')];
      const key = (i: number, s: number): string => [p.getX(i), p.getY(i), p.getZ(i) * s + 0, uv.getX(i), uv.getY(i)].map((v) => (Math.round(v * 500) + 0).toString()).join();
      const right = new Set(Array.from({ length: p.count }, (_, i) => key(i, 1)));
      let twins = 0;
      for (let i = 0; i < p.count; i++) if (right.has(key(i, -1))) twins++;
      expect(twins / p.count, `${id}: each point has its twin on the other flank`).toBeGreaterThan(0.93);
      expect(flank(id, -1) / flank(id, 1), `${id} right against left`).toBeGreaterThan(0.72);
    }
  });
  it('in the tank: one mesh that keeps its picture\'s place', () => {
    const m = mergedFishMesh(buildFish3d('mirage_koi', []))!;
    expect(m.geometry.getAttribute('color')).toBeDefined();
    expect(m.geometry.index!.count / 3).toBeGreaterThan(900);
    expect(m.geometry.getAttribute('position').count).toBeLessThan(1000); // corners stay shared: 24 of these swim in one room
  });
});
