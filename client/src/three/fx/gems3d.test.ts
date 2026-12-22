import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DROP_MAGNET_PX, GEM_DENOMS, PALETTE, PALETTE_NAMES } from '@pixel-hotel/shared';
import { facetTone } from './gemShapes.ts';
import { inPalette } from '../core/ramps.ts';
import { FLY_IN_S, flyCurve, followK, GEM_GLASS, GEM_LOOKS, gemLookOf, gemValueScale, magnetLift, sparkleOf, sweepAt } from './gemLook.ts';
import { GemField, GemLayer, gemBackGeometry, gemGeometry, sweepPhase, type GemSpot } from './gems3d.ts';
import { GEM_FIELD } from './gemMerge.ts';

describe('gem looks (owner 2 Dec)', () => {
  it('five looks, each its own colour family, growing with value (0.55 .. 1.2 of the base)', () => {
    const scales = GEM_DENOMS.map((d) => GEM_LOOKS[d].scale);
    expect(scales).toEqual([1.2, 1, 0.8, 0.65, 0.55]);
    const mids = new Set(GEM_DENOMS.map((d) => GEM_LOOKS[d].ramp[1]));
    expect(mids.size).toBe(5);
    expect(GEM_LOOKS[1].ramp[1]).toBe('sky');
    expect(gemLookOf(120).denom).toBe(100);
    expect(gemLookOf(3).denom).toBe(1);
  });

  it('GS2: each cut uses only its Endesga ramp, all three steps, faces outward and stays cheap (<= 112 triangles)', () => {
    for (const d of GEM_DENOMS) {
      const g = gemGeometry(d);
      const pos = g.getAttribute('position');
      expect(pos.count / 3).toBeLessThanOrEqual(112);
      const col = g.getAttribute('color');
      const hexes = new Set<string>();
      for (let i = 0; i < col.count; i++) hexes.add(`#${new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHexString()}`);
      for (const h of hexes) expect(inPalette(h)).toBe(true);
      // GEM LIGHT FIX 4 DEC: the ramp's three steps plus the coloured deep tone (the same as dark for some cuts), never black
      expect(hexes.size).toBeGreaterThanOrEqual(3);
      expect(hexes.size).toBeLessThanOrEqual(4);
      expect(hexes.has(`#${new THREE.Color(PALETTE[PALETTE_NAMES.indexOf('outline')]!).getHexString()}`), `${d} no black facet`).toBe(false);
      // ONE light: no underside facet (normal y < -0.3) carries the light step
      const lightHex = `#${new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(GEM_LOOKS[d].ramp[2])]!).getHexString()}`;
      const nrm = g.getAttribute('normal');
      for (let i = 0; i < nrm.count; i++) {
        if (nrm.getY(i) >= -0.3) continue;
        expect(`#${new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHexString()}`, `${d} underside lit`).not.toBe(lightHex);
      }
      // outward: every triangle's normal points away from the bounding-box centre
      const c = new THREE.Vector3();
      g.boundingBox!.getCenter(c);
      const a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Vector3();
      let inward = 0;
      for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i);
        b.fromBufferAttribute(pos, i + 1).sub(a);
        e.fromBufferAttribute(pos, i + 2).sub(a);
        const n = b.clone().cross(e);
        const m = a.clone().add(b.clone().multiplyScalar(1 / 3)).add(e.clone().multiplyScalar(1 / 3)).sub(c);
        if (n.dot(m) < -1e-9) inward++;
      }
      expect(inward).toBe(0);
      g.dispose();
    }
  });

  it('GEM LIGHT FIX 4 DEC: ONE light: the underside is mid toward the key, deepest away from it (no glow); upper facets keep the ramp', () => {
    const key = new THREE.Vector3(-0.6, 0.75, 0.35).normalize();
    const down = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, -0.7, z).normalize();
    expect(facetTone(down(0.6, -0.35), key, false)).toBe('deep');
    expect(facetTone(down(-0.6, 0.35), key, false)).toBe('mid');
    expect(facetTone(down(0.6, 0.35), key, false)).toBe('dark');
    expect(facetTone(down(0.35, 0.6), key, false)).toBe('mid'); // the front of the pavilion keeps a soft lift
    expect(facetTone(key.clone(), key, false)).toBe('light');
    expect(facetTone(new THREE.Vector3(0, -1, 0), key, true)).toBe('mid'); // the table never takes the underside rule
  });

  it('GS2: five silhouettes by proportion: round chip ~1:1, baguette long, kite tall, brilliant wide', () => {
    const size = (d: (typeof GEM_DENOMS)[number]): THREE.Vector3 => {
      const g = gemGeometry(d);
      const s = new THREE.Vector3();
      g.boundingBox!.getSize(s);
      g.dispose();
      return s;
    };
    const one = size(1), five = size(5), kite = size(10), dbl = size(50), crown = size(100);
    expect(one.x / one.y).toBeGreaterThan(1.1);
    expect(one.x / one.y).toBeLessThan(1.45);
    expect(five.x / five.z).toBeGreaterThan(2.2); // the long gem
    expect(kite.y / kite.x).toBeGreaterThan(1.8); // tall
    // G2: the double point stands (taller than wide, less than the kite), the crown stone is wide
    expect(dbl.y / dbl.x).toBeGreaterThan(1.25);
    expect(dbl.y / dbl.x).toBeLessThan(kite.y / kite.x);
    expect(crown.x / crown.y).toBeGreaterThan(1.3);
  });

  it('G2: triangle budget per cut (GEM 22 DEC: 1 = 24 (hex chip), 5 = 36, 10 = 36, 50 = 64, 100 <= 96)', () => {
    const tris = (d: (typeof GEM_DENOMS)[number]): number => {
      const g = gemGeometry(d);
      const n = g.getAttribute('position').count / 3;
      g.dispose();
      return n;
    };
    expect([1, 5, 10, 50].map((d) => tris(d as 1))).toEqual([24, 36, 36, 64]);
    expect(tris(100)).toBeLessThanOrEqual(96);
  });

  it('G2: the 50 double point is amber, its light gold covers at most a sixth of the surface (never reads as rank gold)', () => {
    const g = gemGeometry(50);
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    const gold = `#${new THREE.Color(PALETTE[PALETTE_NAMES.indexOf('gold')]!).getHexString()}`;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    let all = 0, lit = 0;
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1).sub(a);
      c.fromBufferAttribute(pos, i + 2).sub(a);
      const area = b.cross(c).length() / 2;
      all += area;
      if (`#${new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHexString()}` === gold) lit += area;
    }
    expect(lit / all).toBeLessThanOrEqual(1 / 6);
    g.dispose();
  });

  it('G2: the inner layer uses only the deep and dark tones (the shadow side never outshines the lit side)', () => {
    for (const d of GEM_DENOMS) {
      const g = gemBackGeometry(d);
      const col = g.getAttribute('color');
      const ok = new Set([GEM_LOOKS[d].deep, GEM_LOOKS[d].ramp[0]].map((n) => `#${new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(n)]!).getHexString()}`));
      for (let i = 0; i < col.count; i++) expect(ok.has(`#${new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHexString()}`)).toBe(true);
      g.dispose();
    }
  });

  it('G2: a crown stone over 100 grows with its value, at most 1.2 x; the sweep crosses for 0.3 s of every 2.4 s', () => {
    expect(gemValueScale(100)).toBe(1);
    expect(gemValueScale(300)).toBeCloseTo(1.1);
    expect(gemValueScale(5000)).toBeCloseTo(1.2);
    let on = 0;
    for (let t = 0; t < 24; t += 0.01) if (sweepAt(t, 0.7) >= 0) on++;
    expect(on / 2400).toBeCloseTo(GEM_GLASS.sweepS / GEM_GLASS.periodS, 2);
    expect(sweepPhase(1)).not.toBeCloseTo(sweepPhase(2));
  });
});

describe('pickup curves are time-based, not frame-based', () => {
  it('flyCurve: starts slow, speeds up, lands exactly, small arc, shrinks at the end', () => {
    expect(flyCurve(0)).toEqual({ p: 0, lift: 0, scale: 1 });
    const end = flyCurve(1);
    expect(end.p).toBeCloseTo(1);
    expect(end.lift).toBeCloseTo(0);
    expect(end.scale).toBeCloseTo(0.15);
    // Ease-in: the first quarter covers less than a quarter of the way, and every step moves forward.
    expect(flyCurve(0.25).p).toBeLessThan(0.25);
    for (let k = 0.05; k <= 1; k += 0.05) expect(flyCurve(k).p).toBeGreaterThanOrEqual(flyCurve(k - 0.05).p);
    expect(flyCurve(0.5).lift).toBeGreaterThan(0.3);
  });

  it('followK closes the same share over the same time at 30 and 144 fps', () => {
    const after = (fps: number): number => {
      let gap = 1;
      for (let i = 0; i < fps / 2; i++) gap *= 1 - followK(1 / fps); // half a second
      return gap;
    };
    expect(after(30)).toBeCloseTo(after(144), 6);
  });

  it('magnetLift: 0 at the radius edge and on arrival, up in between', () => {
    expect(magnetLift(DROP_MAGNET_PX)).toBeCloseTo(0);
    expect(magnetLift(0)).toBeCloseTo(0);
    expect(magnetLift(DROP_MAGNET_PX / 2)).toBeGreaterThan(0.2);
  });

  it('sparkle is off most of the time and differs per gem', () => {
    let on = 0;
    for (let t = 0; t < 22; t += 0.05) if (sparkleOf(t, 3) > 0) on++;
    expect(on / 440).toBeLessThan(0.2);
    expect(sparkleOf(1, 1)).not.toBe(sparkleOf(1, 2));
  });
});

describe('GemLayer / GemField (instanced, pooled)', () => {
  const run = (f: GemField, spots: GemSpot[], from: number, to: number, avatar = { x: 3, z: 0 }): number => {
    let t = from;
    for (; t < to; t += 1 / 60) f.sync(spots, avatar, 1 / 60, t);
    return t;
  };

  it('draws any number of gems in five instanced meshes and hops a gone gem in with a pop', () => {
    const scene = new THREE.Scene();
    const f = new GemField(scene);
    f.layer.forceLow = false;
    f.layer.forceStill = false;
    // G4: every gem that reaches the avatar reports its value once (the scene pops the pill: no flight to the HUD).
    const arrived: number[] = [];
    f.onArrive = (v, at) => {
      arrived.push(v);
      expect(at.x).toBe(3);
    };
    const spots = [100, 5, 5, 5, 5].map((value, i) => ({ id: `g${i}`, value, x: i * 0.2, z: 0 }));
    // G3: past the landing arc (0.14 s), before they merge (0.25 s after the touch)
    const t0 = run(f, spots, 0, 0.2);
    expect(f.layer.drawn).toBe(5);
    expect(f.lyingDrawn).toBe(5);
    const instanced = f.layer.group.children.filter((c) => c instanceof THREE.InstancedMesh);
    expect(instanced.length).toBe(5 * 2 + 4); // G2: front + inner layer per cut, light spots, glints, pop bits; G3: pickup rings
    // G2: only the cuts present draw (two layers each), every lying gem has its light spot
    const drawing = instanced.filter((m) => m.visible && /^gem(Back)?\d+$/.test(m.name)).map((m) => m.name).sort();
    expect(drawing).toEqual(['gem100', 'gem5', 'gemBack100', 'gemBack5']);
    expect((f.layer.group.getObjectByName('gemSpots') as THREE.InstancedMesh).count).toBe(5);
    f.layer.forceLow = true;
    f.sync(spots, { x: 3, z: 0 }, 1 / 60, t0);
    expect((f.layer.group.getObjectByName('gemSpots') as THREE.InstancedMesh).count).toBe(0);
    expect(f.layer.group.getObjectByName('gemBack5')!.visible).toBe(false);
    f.layer.forceLow = false;
    // All picked up: they fly for FLY_IN_S (the crown stone a bit longer), then pop with a ring on the avatar.
    let t = t0;
    let rings = 0;
    for (let i = 0; i < Math.ceil(GEM_FIELD.crownFlyS * 60) + 2; i++) {
      f.sync([], { x: 3, z: 0 }, 1 / 60, (t += 1 / 60));
      rings = Math.max(rings, f.layer.bursts.rings);
    }
    expect(f.layer.drawn).toBe(0);
    expect(f.layer.popping).toBeGreaterThan(0);
    expect(rings).toBeGreaterThan(0);
    expect(arrived.sort((a, b) => a - b)).toEqual([5, 5, 5, 5, 100]);
    for (let i = 0; i < 60; i++) f.sync([], { x: 3, z: 0 }, 1 / 60, (t += 1 / 60));
    expect(f.layer.popping).toBe(0);
    expect(f.layer.bursts).toEqual({ rings: 0, flashes: 0 });
    f.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('G3: lying gems MERGE into the greedy split of their sum (at most 3 stones), the sum never changes, and fly as one', () => {
    const f = new GemField(new THREE.Scene());
    f.layer.forceLow = false;
    f.layer.forceStill = false;
    const spots = [1, 1, 1, 1, 1, 5].map((value, i) => ({ id: `g${i}`, value, x: i * 0.15, z: 0 }));
    const t = run(f, spots, 0, 1.2);
    expect(f.lyingDrawn).toBe(1); // 5 x 1 + 5 = 10: one violet stone
    expect(f.layer.group.getObjectByName('gem10')!.visible).toBe(true);
    const arrived: number[] = [];
    f.onArrive = (v) => arrived.push(v);
    run(f, [], t, t + 1);
    expect(arrived).toEqual([10]); // the group flies as ONE stone worth its sum
  });

  it('G3: part of a merged group picked up: that part flies, the rest stays as the split of what is left', () => {
    const f = new GemField(new THREE.Scene());
    f.layer.forceStill = false;
    const spots = [50, 50, 10].map((value, i) => ({ id: `g${i}`, value, x: i * 0.2, z: 0 }));
    let t = run(f, spots, 0, 1.2);
    expect(f.lyingDrawn).toBe(2); // 110 = 100 + 10
    const arrived: number[] = [];
    f.onArrive = (v) => arrived.push(v);
    t = run(f, spots.slice(1), t, t + 1);
    expect(arrived).toEqual([50]);
    expect(f.lyingDrawn).toBe(2); // 60 = 50 + 10
  });

  it('G3: never more than 12 lying stones per scene (6 on low quality): far groups merge too', () => {
    const f = new GemField(new THREE.Scene());
    f.layer.forceLow = false;
    f.layer.forceStill = false;
    const spots = Array.from({ length: 30 }, (_, i) => ({ id: `g${i}`, value: [1, 5, 10, 50, 100][i % 5]!, x: (i % 6) * 3, z: Math.floor(i / 6) * 3 }));
    const total = spots.reduce((s, g) => s + g.value, 0);
    let t = run(f, spots, 0, 1.5);
    expect(f.lyingDrawn).toBeLessThanOrEqual(GEM_FIELD.cap);
    f.layer.forceLow = true;
    t = run(f, spots, t, t + 1);
    expect(f.lyingDrawn).toBeLessThanOrEqual(GEM_FIELD.lowCap);
    // display only: every gem still arrives with its full value
    const arrived: number[] = [];
    f.onArrive = (v) => arrived.push(v);
    run(f, [], t, t + 1);
    expect(arrived.reduce((s, v) => s + v, 0)).toBe(total);
  });

  it('G3: a gem at rest costs no buffer upload (bob and turn run in the shader)', () => {
    const f = new GemField(new THREE.Scene());
    f.layer.forceLow = false;
    f.layer.forceStill = false;
    const spots = [{ id: 'a', value: 5, x: 0, z: 0 }];
    const t = run(f, spots, 0, 0.6);
    const before = f.layer.uploads(5);
    run(f, spots, t, t + 1);
    expect(f.layer.uploads(5)).toBe(before);
  });

  it('G3: reduced motion: no arc, bounce or flight: the gem vanishes at the avatar at once and still reports', () => {
    const f = new GemField(new THREE.Scene());
    f.layer.forceStill = true;
    const spots = [{ id: 'a', value: 10, x: 0, z: 0 }];
    f.sync(spots, { x: 3, z: 0 }, 1 / 60, 0);
    expect(f.lyingDrawn).toBe(1);
    const arrived: number[] = [];
    f.onArrive = (v) => arrived.push(v);
    f.sync([], { x: 3, z: 0 }, 1 / 60, 1 / 60);
    expect(arrived).toEqual([10]);
    expect(f.layer.drawn).toBe(0);
    expect(f.layer.popping).toBe(0);
    expect(f.layer.bursts.rings).toBe(0);
  });

  it('caps at its capacity instead of growing', () => {
    const scene = new THREE.Scene();
    const L = new GemLayer(scene, 4);
    L.begin();
    for (let i = 0; i < 10; i++) L.gem(1, 0, 0, 0, 0);
    L.end(0);
    expect(L.drawn).toBe(4);
    L.dispose();
  });
});
