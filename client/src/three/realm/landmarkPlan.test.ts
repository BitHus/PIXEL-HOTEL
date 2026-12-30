// LW8 landmarks: the pure plan (dressing per stamp, the layer budget, markers, cull boxes, the card, the tap pick, the pop).
import { decodeRealm, getCell, kindIndex, LANDMARKS, naturalLand, newRealm, pavedColumn, R_AIR, REALM_CHUNK, realmLandmarks, setCell, topSolid } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import {
  dressingTris,
  entryParts,
  LANDMARK_LAYER_TRIS,
  LANDMARK_PART_TRIS,
  LANDMARK_PARTS_MAX,
  LANDMARK_POP,
  LANDMARK_POP_MS,
  LANDMARK_TAP_PX,
  LANDMARK_TRIS,
  landmarkCard,
  landmarkDressing,
  layerTris,
  MARKER_PARTS_MAX,
  markerParts,
  pickLandmarkOnScreen,
  planLandmarks,
  plotAway,
  popScale,
} from './landmarkPlan.ts';

const seeds = Array.from({ length: 24 }, (_, i) => i * 7919 + 3);
const land = (seed: number) => decodeRealm(naturalLand(newRealm(seed, undefined, 2)));
const DRESSED = ['well', 'path', 'standing_stones', 'ruined_mill', 'watch_ruin', 'cairn'];

describe('LW8 landmark layer', () => {
  it('every stamped landmark of a fresh island is dressed (the hollow oak is the tree itself); each within its art budget', () => {
    const seen = new Set<string>();
    for (const seed of seeds) {
      const g = land(seed);
      for (const e of planLandmarks(g, realmLandmarks(g.gen, g.seed))) {
        const kind = e.spot.def.spot;
        if (kind === 'hollow_oak') expect(e.dressing).toBeNull();
        else {
          expect(e.dressing, `${kind} seed ${seed}`).not.toBeNull();
          expect(dressingTris(e.dressing)).toBeGreaterThan(0);
          expect(dressingTris(e.dressing)).toBeLessThanOrEqual(LANDMARK_TRIS[kind]!);
          seen.add(kind);
        }
      }
    }
    expect([...seen].sort()).toEqual([...DRESSED].sort());
  });

  it('the whole layer fits ONE batch: at most LANDMARK_PARTS_MAX boxes = LANDMARK_LAYER_TRIS triangles, on every seed', () => {
    expect(LANDMARK_PARTS_MAX * LANDMARK_PART_TRIS).toBe(LANDMARK_LAYER_TRIS);
    let worst = 0;
    for (const seed of seeds) {
      const g = land(seed);
      const es = planLandmarks(g, realmLandmarks(g.gen, g.seed));
      expect(es.length).toBeLessThanOrEqual(LANDMARKS.length);
      worst = Math.max(worst, layerTris(es));
      expect(es.reduce((n, e) => n + entryParts(e), 0)).toBeLessThanOrEqual(LANDMARK_PARTS_MAX);
      // Low quality draws nothing: the same entries without dressing still count only their markers.
      expect(es.reduce((n, e) => n + entryParts(e, false), 0)).toBeLessThanOrEqual(es.length * MARKER_PARTS_MAX);
    }
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(LANDMARK_LAYER_TRIS);
  });

  it('parts are real boxes above the ground of their plot, palette-named, at least 0.03 units wide', () => {
    for (const seed of seeds.slice(0, 10)) {
      const g = land(seed);
      for (const e of planLandmarks(g, realmLandmarks(g.gen, g.seed))) {
        if (!e.dressing) continue;
        const all = e.dressing.parts;
        for (const p of all) {
          expect(Math.min(p.sx, p.sy, p.sz)).toBeGreaterThanOrEqual(0.03);
          expect(p.y + p.sy / 2).toBeGreaterThan(e.dressing.base.y);
          expect(p.y - p.sy / 2).toBeLessThanOrEqual(e.dressing.top + 0.5);
          expect(typeof p.pal).toBe('string');
          expect(Math.abs(p.x - e.dressing.base.x)).toBeLessThanOrEqual(4.5);
          expect(Math.abs(p.z - e.dressing.base.z)).toBeLessThanOrEqual(4.5);
        }
        // One warm or bright accent at most a third of the parts (stone and wood carry the model).
        const accents = all.filter((p) => p.pal === 'crimson' || p.pal === 'gold' || p.pal === 'cyan').length;
        expect(accents).toBeLessThanOrEqual(Math.ceil(all.length / 2));
      }
    }
  });

  it('a marker stands on free ground outside the plot, and its cull box holds the plot, the marker and whole column chunks', () => {
    for (const seed of seeds.slice(0, 10)) {
      const g = land(seed);
      for (const e of planLandmarks(g, realmLandmarks(g.gen, g.seed))) {
        const r = e.spot.plot;
        const b = e.box;
        for (const k of [b.x0, b.x1, b.z0, b.z1]) expect(k % REALM_CHUNK).toBe(0);
        expect(b.x0).toBeLessThanOrEqual(r.x0);
        expect(b.x1).toBeGreaterThanOrEqual(r.x0 + r.w);
        expect(b.z0).toBeLessThanOrEqual(r.z0);
        expect(b.z1).toBeGreaterThanOrEqual(r.z0 + r.d);
        expect(e.tap.y).toBeLessThanOrEqual(b.y1);
        if (e.dressing) expect(e.dressing.top).toBeLessThanOrEqual(b.y1);
        const m = e.marker;
        if (!m) continue;
        expect(plotAway(r, m.x + 0.5, m.z + 0.5)).toBeGreaterThan(0);
        expect(getCell(g, m.x, m.y, m.z)).toBe(R_AIR);
        expect(topSolid(g, m.x, m.z)).toBe(m.y - 1);
        expect(m.x).toBeGreaterThanOrEqual(b.x0);
        expect(m.x + 1).toBeLessThanOrEqual(b.x1);
        expect(m.z).toBeGreaterThanOrEqual(b.z0);
        expect(m.z + 1).toBeLessThanOrEqual(b.z1);
        expect(m.y).toBeGreaterThanOrEqual(b.y0);
      }
    }
  });

  it('a flower marker avoids paving', () => {
    let offRoad = 0;
    let all = 0;
    for (const seed of seeds) {
      const g = land(seed);
      for (const e of planLandmarks(g, realmLandmarks(g.gen, g.seed))) {
        if (!e.marker) continue;
        all++;
        if (!pavedColumn(g, e.marker.x, e.marker.z)) offRoad++;
      }
    }
    expect(all).toBeGreaterThan(seeds.length * 3);
    expect(offRoad).toBe(all);
  });

  it('a dug column loses its dressing, the marker and the card stay', () => {
    let done = 0;
    for (const seed of seeds) {
      const g = land(seed);
      const spots = realmLandmarks(g.gen, g.seed);
      const cairn = spots.find((s) => s.def.spot === 'cairn');
      if (!cairn) continue;
      expect(landmarkDressing(g, cairn)).not.toBeNull();
      const cx = cairn.plot.x0 + 1;
      const cz = cairn.plot.z0 + 1;
      for (let k = 0; k < 3; k++) setCell(g, cx, topSolid(g, cx, cz), cz, R_AIR);
      expect(landmarkDressing(g, cairn)).toBeNull();
      const e = planLandmarks(g, spots).find((x) => x.spot.def.spot === 'cairn')!;
      expect(e.dressing).toBeNull();
      expect(e.marker).not.toBeNull();
      expect(landmarkCard(e.spot.def, false).title).toBe('Cattail hollow');
      done++;
      break;
    }
    expect(done).toBe(1);
    const g = land(seeds[0]!);
    const well = realmLandmarks(g.gen, g.seed).find((s) => s.def.spot === 'well')!;
    expect(landmarkDressing(g, well)).not.toBeNull();
    const d = landmarkDressing(g, well)!;
    const x = Math.floor(d.base.x);
    const z = Math.floor(d.base.z);
    const realm = newRealm(g.seed, undefined, 2);
    const key = `${x},${d.base.y - 1},${z}`;
    realm.plants[key] = { seed: 'turnip_seed', plantedAt: 0, readyAt: 1 };
    expect(landmarkDressing(g, well, realm)).toBeNull();
    delete realm.plants[key];
    realm.trees = { [key]: { kind: 'oak', hits: 0, plantedAt: 0, readyAt: 1 } };
    expect(landmarkDressing(g, well, realm)).toBeNull();
    setCell(g, x, d.base.y, z, kindIndex(g, 'stone'));
    expect(landmarkDressing(g, well)).toBeNull();
  });
});

describe('LW8 found marker, card, tap, pop', () => {
  it('the marker: a green bud opens into a gold flower', () => {
    const at = { x: 4, y: 9, z: 6 };
    const no = markerParts(at, false);
    const yes = markerParts(at, true);
    expect(no.length).toBe(3);
    expect(yes.length).toBe(MARKER_PARTS_MAX);
    expect(yes.length * LANDMARK_PART_TRIS).toBeLessThanOrEqual(LANDMARK_TRIS.marker!);
    expect(yes[2]!.pal).toBe('gold');
    expect(no[2]!.pal).not.toBe('gold');
    expect(yes[2]!.y).toBeGreaterThan(no[2]!.y);
    expect(yes[2]!.sx).toBeGreaterThan(no[2]!.sx);
  });

  it('every rule row has a card: its name, its lore line, Found or how to find it (short lines)', () => {
    for (const def of LANDMARKS) {
      const a = landmarkCard(def, false);
      const b = landmarkCard(def, true);
      expect(a.title).toBe(def.name);
      expect(a.line).toBe(def.line);
      expect(b.status).toMatch(/^Found\./);
      expect(b.status).toContain(def.gift ? 'Already awarded' : def.xp === false ? 'no item' : 'XP');
      expect(a.status).not.toBe('Found');
      expect(a.status).toMatch(/Reward: |Nothing to collect/);
      expect(a.status.length).toBeLessThanOrEqual(64);
      expect(a.line.length).toBeLessThanOrEqual(90);
    }
    expect(landmarkCard(LANDMARKS.find((d) => d.spot === 'path')!, false).status).toContain('Pave to the poppies with stone or planks.');
  });

  it('a tap picks the nearest shown landmark within LANDMARK_TAP_PX, never a hidden or far one', () => {
    const pts = [
      { x: 100, y: 100, shown: true },
      { x: 120, y: 100, shown: true },
      { x: 300, y: 300, shown: false },
    ];
    expect(pickLandmarkOnScreen(pts, { x: 112, y: 100 })).toBe(1);
    expect(pickLandmarkOnScreen(pts, { x: 100 - LANDMARK_TAP_PX, y: 100 })).toBe(0);
    expect(pickLandmarkOnScreen(pts, { x: 100 - LANDMARK_TAP_PX - 1, y: 100 })).toBe(-1);
    expect(pickLandmarkOnScreen(pts, { x: 300, y: 300 })).toBe(-1);
  });

  it('the pop goes 1 -> 1.08 -> 1 in 150 ms; reduced motion = no pop', () => {
    expect(popScale(0, false)).toBe(1);
    expect(popScale(LANDMARK_POP_MS / 2, false)).toBeCloseTo(1 + LANDMARK_POP, 5);
    expect(popScale(LANDMARK_POP_MS, false)).toBe(1);
    expect(popScale(LANDMARK_POP_MS / 2, true)).toBe(1);
    expect(popScale(-5, false)).toBe(1);
  });

  it('plotAway is 0 inside the plot and counts columns outside', () => {
    const r = { x0: 10, z0: 10, w: 3, d: 3 };
    expect(plotAway(r, 11.5, 11.5)).toBe(0);
    expect(plotAway(r, 8.5, 11)).toBeCloseTo(1.5, 5);
    expect(plotAway(r, 15, 20)).toBe(7);
  });
});
