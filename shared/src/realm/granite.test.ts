import { describe, expect, it } from 'vitest';
import { BUILD_CELL } from '../config.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { readSave, toSaveText } from '../save.ts';
import { chunkOf, decodeRealm, storeChunk } from './codec.ts';
import { addGraniteVeins, needsGraniteVeins } from './granite.ts';
import { getCell, kindIndex, kindOf, R_AIR, R_STONE, R_WATER, setCell, type RealmCell } from './grid.ts';
import { realmBlockId } from './kinds.ts';
import { naturalLand } from './naturalLand.ts';
import { newRealm, realmKey, type RealmState } from './state.ts';
import { hitRealmBlock } from './punch.ts';
import { writeRealmCell } from './place.ts';
import { findSpawn } from './terrain.ts';

const island = (seed: number) => naturalLand(newRealm(seed, undefined, 2));
function graniteCells(r: RealmState) {
  const g = decodeRealm(r);
  const granite = g.palette.indexOf('t:granite');
  const cells: RealmCell[] = [];
  for (let k = g.cells.indexOf(granite); k >= 0; k = g.cells.indexOf(granite, k + 1)) {
    cells.push({ x: k % g.w, y: Math.floor(k / (g.w * g.d)), z: Math.floor(k / g.w) % g.d });
  }
  return cells;
}

describe('island granite', () => {
  it.each([7, 5150, 41425])('changes only natural stone, with an exposed marker away from spawn on seed %i', seed => {
    const land = island(seed);
    const before = decodeRealm(land);
    const spawn = findSpawn(before);
    const saved = JSON.stringify(land);
    const next = addGraniteVeins(land);
    expect(JSON.stringify(land)).toBe(saved);
    expect(addGraniteVeins(island(seed))).toEqual(next);
    expect(next.palette.slice(0, -1)).toEqual(land.palette);
    const after = decodeRealm(next);
    expect(findSpawn(after)).toEqual(spawn);
    const cells = graniteCells(next);
    expect(cells.some(c => getCell(after, c.x, c.y + 1, c.z) === R_AIR)).toBe(true);
    expect(cells.some(c => getCell(after, c.x, c.y + 1, c.z) !== R_AIR)).toBe(true);
    for (const c of cells) {
      expect(getCell(before, c.x, c.y, c.z)).toBe(R_STONE);
      expect(Math.hypot(c.x - spawn.x, c.z - spawn.z)).toBeGreaterThanOrEqual(12);
      expect(realmBlockId(kindOf(after, c.x, c.y, c.z))).toBe('granite');
      setCell(after, c.x, c.y, c.z, R_STONE);
    }
    expect(after.cells.every((v, i) => v === before.cells[i])).toBe(true);
  });

  it.each(['build', 'tunnel', 'plant', 'tree', 'crack', 'drop', 'water'])('leaves a whole edited column alone: %s', edit => {
    const r = island(41425);
    const g = decodeRealm(r);
    const rock = graniteCells(addGraniteVeins(r)).find(c => getCell(g, c.x, c.y + 1, c.z) === R_AIR)!;
    const { x, y, z } = rock;
    const key = realmKey(rock);
    if (edit === 'build') setCell(g, x, y + 1, z, kindIndex(g, 'brick'));
    if (edit === 'tunnel') setCell(g, x, 1, z, R_AIR);
    if (edit === 'plant') r.plants[key] = { seed: 'stone_seed', plantedAt: 1, readyAt: 2 };
    if (edit === 'tree') r.trees = { [key]: { gone: true } };
    if (edit === 'crack') r.cracks[key] = { hits: 1, hitAt: 1 };
    if (edit === 'drop') r.drops.push({
      id: 1, item: 'stone', qty: 1, rank: 'common', x: (x + .5) * BUILD_CELL, y: (z + .5) * BUILD_CELL,
      lvl: y + 1, vx: 0, vy: 0, ageMs: 0, state: 'rest', by: 'break', from: 'block_break', at: 1,
    });
    if (edit === 'water') r.water = [realmKey({ x, y: y + 1, z })];
    const { cx, cz } = chunkOf(x, z);
    storeChunk(r, g, cx, cz);
    const before = decodeRealm(r);
    const after = decodeRealm(addGraniteVeins(r));
    for (let h = 0; h < g.h; h++) expect(getCell(after, x, h, z)).toBe(getCell(before, x, h, z));
  });

  it('keeps a buried seam when every exposed stone column has already been mined', () => {
    const land = island(41425);
    const before = decodeRealm(land);
    const holes: RealmCell[] = [];
    const dirty = new Map<string, ReturnType<typeof chunkOf>>();
    for (let z = before.z0; z < before.z0 + before.size; z++) {
      for (let x = before.x0; x < before.x0 + before.size; x++) {
        for (let y = before.h - 2; y > 0; y--) {
          if (getCell(before, x, y, z) !== R_STONE || getCell(before, x, y + 1, z) !== R_AIR) continue;
          setCell(before, x, y, z, R_AIR);
          holes.push({ x, y, z });
          const chunk = chunkOf(x, z);
          dirty.set(chunk.cx + ',' + chunk.cz, chunk);
          break;
        }
      }
    }
    expect(holes.length).toBeGreaterThan(0);
    for (const { cx, cz } of dirty.values()) storeChunk(land, before, cx, cz);
    const mapped = addGraniteVeins(land);
    const after = decodeRealm(mapped);
    const seams = graniteCells(mapped);
    expect(seams.length).toBeGreaterThan(0);
    expect(seams.every(c => getCell(after, c.x, c.y + 1, c.z) !== R_AIR)).toBe(true);
    expect(holes.every(c => getCell(after, c.x, c.y, c.z) === R_AIR)).toBe(true);
    expect(addGraniteVeins(mapped)).toBe(mapped);
  });

  it('gives a surface find one seed without repeating the bonus after placement', () => {
    const realm = addGraniteVeins(island(7));
    const g = decodeRealm(realm);
    const cell = graniteCells(realm).find(c => getCell(g, c.x, c.y + 1, c.z) === R_AIR)!;
    let state = { ...createNewPlayer(undefined, 0), realm };
    const mine = () => {
      for (let i = 1; i <= 8; i++) {
        const hit = hitRealmBlock(state, g, cell, i * 1200, 0, () => 0.999, null, { ground: false });
        if (!hit.ok) throw Error(hit.problem);
        state = hit.state;
        if (hit.kind === 'broken') return hit.drops;
      }
      throw Error('Granite never broke');
    };
    expect(mine()).toEqual({ materials: { granite: 1, granite_seed: 1 }, gems: 0 });
    state.realm = writeRealmCell(state.realm, g, cell, 'granite');
    expect(mine().materials.granite_seed).toBeUndefined();
  });

  it('survives save repair and never replaces an exhausted vein', () => {
    const realm = addGraniteVeins(island(7));
    const state = { ...createNewPlayer(undefined, 0), realm };
    const loaded = readSave(toSaveText(state, 1));
    if (!loaded.ok) throw Error(loaded.problem);
    expect(loaded.state.realm.palette).toEqual(realm.palette);
    expect(loaded.state.realm.chunks).toEqual(realm.chunks);
    const g = decodeRealm(realm);
    for (const { x, y, z } of graniteCells(realm)) {
      setCell(g, x, y, z, R_AIR);
      const { cx, cz } = chunkOf(x, z);
      storeChunk(realm, g, cx, cz);
    }
    const mined = readSave(toSaveText(state, 2));
    if (!mined.ok) throw Error(mined.problem);
    expect(graniteCells(mined.state.realm)).toHaveLength(0);
    expect(addGraniteVeins(mined.state.realm)).toBe(mined.state.realm);
  });

  it('skips legacy worlds and keeps the water index free even after a later placement', () => {
    for (const gen of [1, 3]) {
      const r = newRealm(7, undefined, gen);
      expect(addGraniteVeins(r)).toBe(r);
    }
    const r = island(7);
    while (r.palette.length < R_WATER - 2) r.palette.push('stone');
    expect(needsGraniteVeins(r)).toBe(true);
    const migrated = addGraniteVeins(r);
    expect(kindIndex(decodeRealm(migrated), 'granite')).toBe(R_WATER - 1);
    r.palette.push('brick');
    expect(addGraniteVeins(r)).toBe(r);
    r.palette.push('planks');
    expect(addGraniteVeins(r)).toBe(r);
  });
});
