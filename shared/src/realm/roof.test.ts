import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS } from '../config/blocks.ts';
import { readSave, toSaveText } from '../save.ts';
import { decodeRealm } from './codec.ts';
import { isSolid, kindOf } from './grid.ts';
import { naturalLand } from './naturalLand.ts';
import { findRealmPath } from './walk.ts';
import { intentOf, type Face } from './target.ts';
import { isRoofBlock, isRoofKind, isStairKind, placedKind, realmBlockId, realmHardness } from './kinds.ts';
import { placeRealmBlock, realmPlaceProblem, writeRealmCell } from './place.ts';
import { hitRealmBlock } from './punch.ts';
import { surveyScan } from './surveyChecks.ts';
import { always, realmKit } from './testKit.ts';
import { undoRealmLine } from './undo.ts';

const roofs = ['roof_tiles', 'slate_roof', 'wood_shingles'] as const;

describe('island roof slopes', () => {
  it('builds a 4×4 gable from two reachable steps and the side faces of the previous row', () => {
    const { s, sp } = realmKit({ planks: 12, roof_tiles: 16 }, 2);
    let state = { ...s, realm: naturalLand(s.realm) };
    const g = decodeRealm(state.realm);
    let feet = sp;
    let at = 1000;
    const { x, y, z } = sp;
    const put = (face: Face, facing?: number) => {
      const id = facing === undefined ? 'planks' : 'roof_tiles';
      expect(isSolid(g, face.x, face.y, face.z)).toBe(true);
      expect(intentOf(feet, face, id)).toBe('place');
      const body = { x: feet.x + 0.5, y: feet.y, z: feet.z + 0.5 };
      at += 1000;
      const r = placeRealmBlock(state, g, face, id, at, body, facing);
      if (!r.ok) throw new Error(r.problem);
      state = r.state;
    };
    const up = [0, 1, 0] as const;
    for (const dx of [-3, 2]) put({ x: x + dx, y: y - 1, z, n: up });
    for (const west of [true, false]) {
      const step = { x: x + (west ? -3 : 2), y: y + 1, z };
      expect(findRealmPath(g, feet, c => c.x === step.x && c.y === step.y && c.z === z, step).reached).toBe(true);
      feet = step;
      for (const dx of west ? [-1, -2] : [0, 1]) {
        const height = dx === -1 || dx === 0 ? 3 : 2;
        const facing = west ? 1 : 3;
        for (let h = 0; h < height; h++) put({ x: x + dx, y: y + h - 1, z: z - 2, n: up });
        put({ x: x + dx, y: y + height - 1, z: z - 2, n: up }, facing);
        for (let dz = -2; dz < 1; dz++) put({ x: x + dx, y: y + height, z: z + dz, n: [0, 0, 1] }, facing);
      }
    }
    const saved = readSave(toSaveText(state, at));
    if (!saved.ok) throw new Error(saved.problem);
    const grid = decodeRealm(saved.state.realm);
    for (let dx = -2; dx < 2; dx++) for (let dz = -2; dz < 2; dz++) {
      const h = dx === -1 || dx === 0 ? 3 : 2;
      expect(kindOf(grid, x + dx, y + h, z + dz)).toBe(dx < 0 ? 'roof_tiles@1' : 'roof_tiles@3');
    }
    expect(saved.state.player.materials.roof_tiles ?? 0).toBe(0);
    expect(saved.state.player.wallet).toEqual(s.player.wallet);
  });

  it('only tags the three roof materials and keeps stairs distinct', () => {
    for (const id of roofs) {
      expect(isRoofBlock(id)).toBe(true);
      expect(placedKind(id)).toBe(id + '@0');
      expect(placedKind(id, -1)).toBe(id + '@0');
      expect(isRoofKind(id + '@4')).toBe(false);
    }
    expect(placedKind('planks', 2)).toBe('planks');
    expect(placedKind('oak_stairs', 2)).toBe('oak_stairs@2');
    expect(isStairKind('oak_stairs@2')).toBe(true);
    expect(isRoofKind('oak_stairs@2')).toBe(false);
  });

  it.each(roofs)('saves all four %s rotations and reclaims each once without bonus drops', (id) => {
    const { s, ground, body } = realmKit({ [id]: 1 }, 2);
    let state = s;
    let at = 1000;
    for (let facing = 0; facing < 4; facing++) {
      const placed = placeRealmBlock(state, decodeRealm(state.realm), { ...ground, n: [0, 1, 0] }, id, at, body, facing);
      if (!placed.ok) throw new Error(placed.problem);
      expect(placed.state.player.materials[id] ?? 0).toBe(0);
      const saved = readSave(toSaveText(placed.state, at));
      if (!saved.ok) throw new Error(saved.problem);
      expect(saved.dropped).toBe(0);
      state = saved.state;
      const g = decodeRealm(state.realm);
      const { x, y, z } = placed.cell;
      const kind = kindOf(g, x, y, z);
      expect(kind).toBe(id + '@' + facing);
      expect(isRoofKind(kind)).toBe(true);
      expect(isStairKind(kind)).toBe(false);
      expect(realmBlockId(kind)).toBe(id);
      expect(surveyScan(g).full(x, y, z)).toBe(false);
      expect(realmPlaceProblem(state.realm, g, { x, y: y + 1, z }, body)).toBe('stairs');
      for (let hit = 0; hit < realmHardness(kind)!; hit++) {
        at += BLOCK_HIT_COOLDOWN_MS;
        const r = hitRealmBlock(state, g, placed.cell, at, at - BLOCK_HIT_COOLDOWN_MS, always(facing % 2 ? 0.99 : 0), body);
        if (!r.ok) throw new Error(r.problem);
        state = r.state;
      }
      expect(kindOf(g, x, y, z)).toBe('air');
      expect(state.realm.drops).toEqual([]);
      expect(state.player.materials).toEqual(s.player.materials);
      expect(state.player.wallet).toEqual(s.player.wallet);
      expect(state.ledger.at(-1)).toMatchObject({ reason: 'block_break', materials: { [id]: 1 } });
      at += BLOCK_HIT_COOLDOWN_MS;
    }
  });

  it('undo returns one matching slope and cannot reclaim it twice', () => {
    const { s, g, ground, body } = realmKit({ slate_roof: 1 }, 2);
    const placed = placeRealmBlock(s, g, { ...ground, n: [0, 1, 0] }, 'slate_roof', 100, body, 3);
    if (!placed.ok) throw new Error(placed.problem);
    const undone = undoRealmLine(placed.state, g, [placed.cell], 'slate_roof', 200);
    expect(undone.returned).toBe(1);
    expect(undone.state.player.materials).toEqual(s.player.materials);
    expect(undoRealmLine(undone.state, g, [placed.cell], 'slate_roof', 300).returned).toBe(0);
  });

  it('keeps old untagged roof cubes flat and stackable through a save round trip', () => {
    const { s, g, ground } = realmKit({}, 2);
    const { x, z } = ground;
    const y = ground.y + 1;
    const realm = writeRealmCell(s.realm, g, { x, y, z }, 'roof_tiles');
    const saved = readSave(toSaveText({ ...s, realm }, 10));
    if (!saved.ok) throw new Error(saved.problem);
    const grid = decodeRealm(saved.state.realm);
    expect(kindOf(grid, x, y, z)).toBe('roof_tiles');
    expect(isRoofKind('roof_tiles')).toBe(false);
    expect(surveyScan(grid).full(x, y, z)).toBe(true);
    expect(realmPlaceProblem(saved.state.realm, grid, { x, y: y + 1, z }, null)).toBeNull();
  });
});
