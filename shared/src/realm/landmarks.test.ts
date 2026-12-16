// WG12 FIRST LANDMARKS: placed from the seed, found once each, xp + one existing decor piece, never gems or gold.
import { describe, expect, it } from 'vitest';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { xpFor } from '../xp.ts';
import { decodeRealm } from './codec.ts';
import { world2 } from './gen2/world.ts';
import { kindIndex, type RealmGrid, setCell, topSolid } from './grid.ts';
import { discoverLandmarks, LANDMARK_FIND_RADIUS, LANDMARKS, landmarksAt, pathPrideIntact, realmLandmarks } from './landmarks.ts';
import { newRealm } from './state.ts';
import { naturalLand } from './naturalLand.ts';
import { findSpawn } from './terrain.ts';
import { realmKit } from './testKit.ts';

const seeds = Array.from({ length: 40 }, (_, i) => i * 7919 + 3);

/** A new game whose realm is the gen 2 island of `seed`. */
function island(seed: number): { s: GameState; g: RealmGrid } {
  const { s: s0 } = realmKit(undefined, 2);
  const s = { ...s0, realm: newRealm(seed, undefined, 2) };
  return { s, g: decodeRealm(s.realm) };
}

describe('WG12 landmarks: the list and where they stand', () => {
  it('the list is fixed: old well, path pride, mill, stones, hollow oak, watch ruin, cairn (7 ids); every gift is an existing furniture piece', () => {
    expect(LANDMARKS.map((d) => d.id)).toEqual(['old_well', 'path_pride', 'ruined_mill', 'standing_stones', 'hollow_oak', 'watch_ruin', 'marsh_cairn']);
    for (const d of LANDMARKS) if (d.gift) expect(getFurnitureType(d.gift).id).toBe(d.gift);
  });

  it('gen 1 lands have none; gen 2 is deterministic, always has the well and path pride, and the regional ones follow the regions', () => {
    expect(realmLandmarks(1, 5)).toEqual([]);
    for (const seed of seeds) {
      const a = realmLandmarks(2, seed).map((s) => [s.def.id, s.plot]);
      expect(realmLandmarks(2, seed).map((s) => [s.def.id, s.plot])).toEqual(a);
      const ids = a.map((x) => x[0]);
      expect(ids).toContain('old_well');
      expect(ids).toContain('path_pride');
      const themes = world2(seed).regions.map((r) => r.theme);
      if (!themes.includes('orchard')) expect(ids).not.toContain('ruined_mill');
      if (!themes.includes('birchwood') && !themes.includes('heath')) expect(ids).not.toContain('standing_stones');
      if (!themes.includes('pine')) expect(ids).not.toContain('watch_ruin');
      if (!themes.includes('marsh')) expect(ids).not.toContain('marsh_cairn');
    }
  });

  it('over 40 seeds the mill, the stones and the hollow oak turn up in many worlds', () => {
    const count = (id: string): number => seeds.filter((s) => realmLandmarks(2, s).some((l) => l.def.id === id)).length;
    expect(count('ruined_mill')).toBeGreaterThan(5);
    expect(count('standing_stones')).toBeGreaterThan(10);
    expect(count('hollow_oak')).toBeGreaterThan(seeds.length / 2);
    expect(count('watch_ruin')).toBeGreaterThan(5);
    expect(count('marsh_cairn')).toBeGreaterThan(5);
  });
});

describe('WG12 path pride', () => {
  it('accepts a stone trail from the natural spawn to the poppies and remembers earlier discoveries', () => {
    const realm = naturalLand(newRealm(seeds[0]!, undefined, 2));
    const g = decodeRealm(realm);
    const start = findSpawn(g);
    const target = realmLandmarks(2, g.seed).find(s => s.def.id === 'path_pride')!.plot;
    expect(pathPrideIntact(g)).toBe(false);
    const stone = kindIndex(g, 'stone');
    let { x, z } = start;
    while (true) {
      setCell(g, x, topSolid(g, x, z) + 1, z, stone);
      if (x !== target.x0) x += Math.sign(target.x0 - x);
      else if (z !== target.z0) z += Math.sign(target.z0 - z);
      else break;
    }
    expect(landmarksAt(g, {}, x, z).map(d => d.id)).toContain('path_pride');
    expect(landmarksAt(g, { path_pride: 0 }, x, z)).toEqual([]);
  });

  it('the seeded road joins the porch to the gate on a fresh island (10 seeds)', () => {
    for (const seed of seeds.slice(0, 10)) expect(pathPrideIntact(island(seed).g)).toBe(true);
  });

  it('a gap across the road breaks it; paving the gap with stone mends it', () => {
    const { g } = island(seeds[0]!);
    const w = world2(g.seed);
    const gate = w.sites.find((x) => x.kind === 'gate')!;
    // Every road column on one Chebyshev ring around the door (ring 8 is outside the porch, the gate is farther).
    const cut: [number, number][] = [];
    for (let i = 0; i < w.w * w.d; i++) {
      const x = i % w.w;
      const z = (i - x) / w.w;
      if (w.path[i] && Math.max(Math.abs(x - w.door.x), Math.abs(z - w.door.z)) === 8) cut.push([x, z]);
    }
    expect(cut.length).toBeGreaterThan(0);
    for (const [x, z] of cut) setCell(g, x, topSolid(g, x, z), z, kindIndex(g, 't:dirt'));
    expect(pathPrideIntact(g)).toBe(false);
    expect(landmarksAt(g, undefined, gate.door.x, gate.door.z).map((d) => d.id)).not.toContain('path_pride');
    for (const [x, z] of cut) setCell(g, x, topSolid(g, x, z), z, kindIndex(g, 'stone'));
    expect(pathPrideIntact(g)).toBe(true);
    expect(landmarksAt(g, undefined, gate.door.x, gate.door.z).map((d) => d.id)).toContain('path_pride');
  });
});

describe('WG12 discovery', () => {
  it('standing by the well finds it once: xp, no gift, no gems or gold; a second visit gives nothing', () => {
    const { s, g } = island(seeds[1]!);
    const well = realmLandmarks(2, g.seed).find((l) => l.def.id === 'old_well')!;
    const at = { x: well.plot.x0 - LANDMARK_FIND_RADIUS, z: well.plot.z0 };
    const a = discoverLandmarks(s, g, at, 1000);
    expect(a.found.map((d) => d.id)).toEqual(['old_well']);
    expect(a.state.realm.landmarks).toEqual({ old_well: 1000 });
    expect(a.state.player.wallet).toEqual(s.player.wallet);
    expect(a.state.items.length).toBe(s.items.length);
    const b = discoverLandmarks(a.state, g, at, 2000);
    expect(b.found).toEqual([]);
    expect(b.state).toBe(a.state);
  });

  it('a find adds exactly the landmark xp (xp.json landmark)', () => {
    const { s, g } = island(seeds[1]!);
    const well = realmLandmarks(2, g.seed).find((l) => l.def.id === 'old_well')!;
    const a = discoverLandmarks(s, g, { x: well.plot.x0, z: well.plot.z0 }, 1);
    expect(xpFor({ t: 'landmark' })).toBe(5);
    expect(a.state.player.level).toBe(s.player.level);
    expect(a.state.player.xp).toBe(s.player.xp + 5);
  });

  it('one column too far finds nothing', () => {
    const { s, g } = island(seeds[1]!);
    const well = realmLandmarks(2, g.seed).find((l) => l.def.id === 'old_well')!;
    const r = discoverLandmarks(s, g, { x: well.plot.x0 - LANDMARK_FIND_RADIUS - 1, z: well.plot.z0 + 1 }, 1);
    expect(r.found).toEqual([]);
    expect(r.state).toBe(s);
  });

  it('path pride at the gate gives its decor piece through the ledger (renown reason), never gems or gold', () => {
    const { s, g } = island(seeds[2]!);
    const gate = world2(g.seed).sites.find((x) => x.kind === 'gate')!;
    const r = discoverLandmarks(s, g, gate.door, 5);
    expect(r.found.map((d) => d.id)).toContain('path_pride');
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.items.length).toBe(s.items.length + 1);
    expect(r.state.items.at(-1)!.typeId).toBe('lantern_post');
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'renown', note: 'landmark: Path pride' });
  });

  it('every landmark of a world is found from its spot, once; all of them pay only xp and the listed pieces (8 seeds)', () => {
    for (const seed of seeds.slice(0, 8)) {
      const { s, g } = island(seed);
      const w = world2(seed);
      let cur = s;
      const spots = realmLandmarks(2, seed);
      for (const l of spots) {
        const spot = l.def.spot === 'path' ? w.sites.find((x) => x.kind === 'gate')!.door : { x: l.plot.x0, z: l.plot.z0 };
        cur = discoverLandmarks(cur, g, spot, 7).state;
      }
      expect(Object.keys(cur.realm.landmarks ?? {}).sort()).toEqual(spots.map((l) => l.def.id).sort());
      expect(cur.player.wallet).toEqual(s.player.wallet);
      const gifts = spots.map((l) => l.def.gift).filter((x): x is string => x !== null);
      expect(cur.items.slice(s.items.length).map((i) => i.typeId).sort()).toEqual(gifts.sort());
    }
  });

  it('LW8: the watch ruin and the marsh cairn are found once and marked, with no xp, no gift, no gems or gold (reward = owner open)', () => {
    let seen = 0;
    for (const seed of seeds) {
      for (const l of realmLandmarks(2, seed).filter((x) => x.def.spot === 'watch_ruin' || x.def.spot === 'cairn')) {
        const { s, g } = island(seed);
        const at = { x: l.plot.x0, z: l.plot.z0 };
        const a = discoverLandmarks(s, g, at, 9);
        expect(a.found.map((d) => d.id)).toEqual([l.def.id]);
        expect(a.state.realm.landmarks).toEqual({ [l.def.id]: 9 });
        expect(a.state.player.xp).toBe(s.player.xp);
        expect(a.state.player.wallet).toEqual(s.player.wallet);
        expect(a.state.items.length).toBe(s.items.length);
        expect(discoverLandmarks(a.state, g, at, 10).found).toEqual([]);
        seen++;
      }
      if (seen >= 6) break;
    }
    expect(seen).toBeGreaterThan(0);
  });
});
