import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WOODS, woodsBlocked } from '@pixel-hotel/shared';
import { readNet } from '../models/smallNet.ts';
import { emptyTri } from './woodsModels.ts';
import { addGazebo, addNet, POST, woodsPosts } from './woodsLights.ts';
import { WOODS_NETS } from './woodsNets.ts';

describe('the wood\'s lights and summerhouse (30 Dec)', () => {
  it('a post lights: its glass is apart, and its lantern hangs over a doll\'s head (1.3 cells)', () => {
    const [out, glass] = [emptyTri(), emptyTri()];
    addNet(out, glass, WOODS_NETS.lamp, new THREE.Matrix4());
    expect(glass.pos.length).toBeGreaterThan(9 * 8);
    expect(out.pos.length).toBeGreaterThan(glass.pos.length);
    const ys = glass.pos.filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeGreaterThan(1.3 / POST);
    // Nothing of the lantern hangs lower than that either: beside the foot only air.
    for (let i = 0; i < out.pos.length; i += 3) if (out.pos[i]! > 0.42) expect(out.pos[i + 1]! * POST).toBeGreaterThan(1.3);
  });
  it('every road post stands in a cell nobody walks through', () => {
    for (const p of woodsPosts().slice(0, WOODS.lamps.length)) expect(woodsBlocked(Math.floor(p.x), Math.floor(p.z))).toBe(true);
  });
  it('the summerhouse is open on all four sides: up to a doll\'s height its middle cells stay free', () => {
    const { pos } = readNet(WOODS_NETS.gazebo);
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [Math.abs(pos[i]!), pos[i + 1]!, Math.abs(pos[i + 2]!)];
      if (y > 0.1 && y < 1.4) expect(Math.min(x, z)).toBeGreaterThan(0.36);
    }
    const [out, glass] = [emptyTri(), emptyTri()];
    addGazebo(out, glass);
    expect(glass.pos.length).toBeGreaterThan(0);
  });
});
