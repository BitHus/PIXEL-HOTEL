// REALM S3: the realm mesher (face counts, AO, stairs facing, lava), the chunks a change touches, and the client grid sync.
import { describe, expect, it } from 'vitest';
import {
  chunkOf,
  decodeRealm,
  KIND_SOLID,
  kindIndex,
  kindOf,
  newGrid,
  newRealmTerrain,
  R_LAVA,
  R_STONE,
  R_WATER,
  R_AIR,
  REALM_MAX,
  type RealmGrid,
  setCell,
  storeChunk,
} from '@pixel-hotel/shared';
import { AO, meshChunk, type MeshArrays, type MeshLook, rayBlock, touchedChunks } from './realmMesher.ts';
import { kindColors, meshLookOf } from './realmLooks.ts';
import { gridOf, syncChunks } from './realmSync.ts';
import { WATER_TOP } from './realmMeshCore.ts';

const STAIR = 9;
/** Plain colours; palette index STAIR is a stairs block facing `facing`. */
const look = (facing: number | null = null): MeshLook => ({
  color: () => ({ top: [1, 1, 1], side: [1, 1, 1] }),
  stair: (i) => (i === STAIR ? facing : null),
});
/** An all-air grid whose window is the whole footprint. */
const empty = (): RealmGrid => {
  const g = newGrid(1, 1, REALM_MAX);
  g.flags[STAIR] = KIND_SOLID;
  return g;
};
const faces = (m: MeshArrays): number => m.idx.length / 6;
/** Vertex i of the mesh: position and red channel (the shade, colours are white). */
const vert = (m: MeshArrays, i: number) => ({ x: m.pos[i * 3]!, y: m.pos[i * 3 + 1]!, z: m.pos[i * 3 + 2]!, ny: m.nrm[i * 3 + 1]!, shade: m.col[i * 3]! });
const verts = (m: MeshArrays) => Array.from({ length: m.pos.length / 3 }, (_, i) => vert(m, i));

describe('realm mesher', () => {
  it('draws only faces that touch air: a single block has 6, two side by side 10', () => {
    const g = empty();
    setCell(g, 3, 3, 3, R_STONE);
    expect(faces(meshChunk(g, 0, 0, look()).solid)).toBe(6);
    setCell(g, 4, 3, 3, R_STONE);
    expect(faces(meshChunk(g, 0, 0, look()).solid)).toBe(10);
  });

  it('meshes the whole column height in one chunk (a block at y 20 and one at y 1)', () => {
    const g = empty();
    setCell(g, 2, 20, 2, R_STONE);
    setCell(g, 2, 1, 2, R_STONE);
    expect(faces(meshChunk(g, 0, 0, look()).solid)).toBe(12);
    expect(faces(meshChunk(g, 1, 0, look()).solid)).toBe(0);
  });

  it('AO: a top corner next to a higher block is darker by one step', () => {
    const g = empty();
    setCell(g, 2, 0, 2, R_STONE);
    setCell(g, 3, 1, 2, R_STONE); // over the +x side, one layer up
    const top = verts(meshChunk(g, 0, 0, look()).solid).filter((v) => v.ny === 1 && v.y === 1);
    const near = top.filter((v) => v.x === 3);
    const far = top.filter((v) => v.x === 2);
    expect(near).toHaveLength(2);
    expect(near[0]!.shade / far[0]!.shade).toBeCloseTo(AO[1]! / AO[0]!);
  });

  it('stairs rise toward their facing (0 = -z, 1 = +x) and never hide the face of a block next to them', () => {
    const g = empty();
    setCell(g, 5, 2, 5, STAIR);
    const high = (f: number) => verts(meshChunk(g, 0, 0, look(f)).solid).filter((v) => v.y === 3);
    const mid = (vs: { x: number; z: number }[], k: 'x' | 'z') => vs.reduce((a, v) => a + v[k], 0) / vs.length;
    expect(mid(high(0), 'z')).toBeLessThan(5.5);
    expect(mid(high(1), 'x')).toBeGreaterThan(5.5);
    expect(mid(high(2), 'z')).toBeGreaterThan(5.5);
    expect(mid(high(3), 'x')).toBeLessThan(5.5);
    // Two step boxes = 12 quads; a cube beside it keeps all 6 faces.
    expect(faces(meshChunk(g, 0, 0, look(0)).solid)).toBe(12);
    setCell(g, 6, 2, 5, R_STONE);
    expect(faces(meshChunk(g, 0, 0, look(0)).solid)).toBe(18);
  });

  it('puts lava in its own list with a lower top', () => {
    const g = empty();
    setCell(g, 2, 0, 2, R_LAVA);
    const m = meshChunk(g, 0, 0, look());
    expect(m.solid.idx.length).toBe(0);
    expect(Math.max(...m.lava.pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.82);
  });

  it('WG4: water gets its own list: a surface quad WATER_TOP up, no side faces against banks, foam at bank corners only', () => {
    const g = empty();
    // A 3 x 3 stone basin floor at y 1, rim at y 2, water filling the 1 x 1 middle at y 2 ... then a 3 x 1 trough.
    for (let x = 1; x <= 5; x++) for (let z = 1; z <= 3; z++) setCell(g, x, 1, z, R_STONE);
    for (let x = 1; x <= 5; x++) for (const z of [1, 3]) setCell(g, x, 2, z, R_STONE);
    setCell(g, 1, 2, 2, R_STONE);
    setCell(g, 5, 2, 2, R_STONE);
    for (let x = 2; x <= 4; x++) setCell(g, x, 2, 2, R_WATER);
    const m = meshChunk(g, 0, 0, look());
    // Three surface quads, nothing else (every side touches stone or water).
    expect(faces(m.water)).toBe(3);
    const ys = m.water.pos.filter((_, i) => i % 3 === 1);
    expect(new Set(ys)).toEqual(new Set([2 + WATER_TOP]));
    // Every corner of a 1-wide trough touches the bank: all foam.
    expect(m.water.uv.filter((_, i) => i % 2 === 0).every((f) => f === 1)).toBe(true);
    // The solid faces round the water are made as faces to air (the bed under the water shows).
    expect(verts(m.solid).some((v) => v.ny === 1 && v.y === 2 && v.x >= 2 && v.x <= 5 && v.z === 2)).toBe(true);
  });

  it('WG4: a wide pool has foam-free middle corners, a deeper column is darker, an open edge gets a side face', () => {
    const g = empty();
    for (let x = 0; x <= 6; x++) for (let z = 0; z <= 6; z++) setCell(g, x, 1, z, R_STONE);
    for (let x = 0; x <= 6; x++) for (let z = 0; z <= 6; z++) if (x === 0 || z === 0 || x === 6 || z === 6) setCell(g, x, 2, z, R_STONE);
    for (let x = 1; x <= 5; x++) for (let z = 1; z <= 5; z++) setCell(g, x, 2, z, R_WATER);
    // One column two deep: the floor under (3, 3) is water too, with stone below.
    setCell(g, 3, 1, 3, R_WATER);
    setCell(g, 3, 0, 3, R_STONE);
    const m = meshChunk(g, 0, 0, look());
    const v = (i: number) => ({ x: m.water.pos[i * 3]!, y: m.water.pos[i * 3 + 1]!, z: m.water.pos[i * 3 + 2]!, foam: m.water.uv[i * 2]!, r: m.water.col[i * 3]! });
    const all = Array.from({ length: m.water.pos.length / 3 }, (_, i) => v(i));
    expect(all.filter((p) => p.x === 3 && p.z === 3 && p.y === 2 + WATER_TOP).every((p) => p.foam === 0)).toBe(true);
    expect(all.filter((p) => p.x === 1 && p.z === 1).every((p) => p.foam === 1)).toBe(true);
    expect(faces(m.water)).toBe(25);
    // Open the east rim at (6, 2, 3): the water at (5, 2, 3) shows a side face toward it.
    setCell(g, 6, 2, 3, R_AIR);
    expect(faces(meshChunk(g, 0, 0, look()).water)).toBe(26);
    // A block on top hides the surface.
    setCell(g, 2, 3, 2, R_STONE);
    expect(faces(meshChunk(g, 0, 0, look()).water)).toBe(25);
  });

  it('the ray finds the first block and the face it entered; skipped blocks are looked through', () => {
    const g = empty();
    for (let y = 0; y < 4; y++) setCell(g, 2, y, 2, R_STONE);
    expect(rayBlock(g, [2.5, 9, 2.5], [0, -1, 0], 50)).toMatchObject({ x: 2, y: 3, z: 2, n: [0, 1, 0] });
    expect(rayBlock(g, [2.5, 9, 2.5], [0, -1, 0], 50, (_x, y) => y === 3)?.y).toBe(2);
  });

  it('placed blocks take their room look colours; the base kinds keep the terrain colours; stairs kinds give their facing', () => {
    expect(kindColors('dirt')).toBe(kindColors('t:dirt'));
    expect(kindColors('brick')).not.toBe(kindColors('t:stone'));
    const l = meshLookOf(() => ['air', 'plank_stairs@2', 'brick']);
    expect(l.stair(1)).toBe(2);
    expect(l.stair(2)).toBeNull();
  });
});

describe('realm chunk rebuilds', () => {
  it('a change rebuilds its chunk, and the neighbour across an edge it lies on (the corner: three)', () => {
    expect(touchedChunks(20, 20)).toEqual([{ cx: 1, cz: 1 }]);
    expect(touchedChunks(16, 20)).toEqual([{ cx: 1, cz: 1 }, { cx: 0, cz: 1 }]);
    expect(touchedChunks(31, 20)).toEqual([{ cx: 1, cz: 1 }, { cx: 2, cz: 1 }]);
    expect(touchedChunks(31, 32)).toEqual([{ cx: 1, cz: 2 }, { cx: 2, cz: 2 }, { cx: 1, cz: 1 }, { cx: 2, cz: 1 }]);
  });

  it('the client grid copies the saved palette, then takes a changed chunk from the saved diff', () => {
    const saved = newRealmTerrain(7);
    const client = gridOf(saved);
    expect(client.palette).not.toBe(saved.palette);
    // What the API does on a place: its own grid, a new kind, the chunk re-encoded into a new realm.
    const apiGrid = decodeRealm({ ...saved, palette: [...saved.palette] });
    const x = apiGrid.x0 + 3;
    const z = apiGrid.z0 + 3;
    setCell(apiGrid, x, 12, z, kindIndex(apiGrid, 'brick'));
    const next = { ...saved, palette: apiGrid.palette, chunks: { ...saved.chunks } };
    const { cx, cz } = chunkOf(x, z);
    storeChunk(next, apiGrid, cx, cz);
    expect(kindOf(client, x, 12, z)).toBe('air');
    expect(syncChunks(client, next, [{ cx, cz }, { cx, cz }])).toEqual([{ cx, cz }]);
    expect(kindOf(client, x, 12, z)).toBe('brick');
    expect(saved.palette).not.toContain('brick');
  });

  it('WG4: a pour or scoop of PLACED water reaches the client grid (saved as air in the diff, laid back from realm.water)', () => {
    const saved = newRealmTerrain(7);
    const client = gridOf(saved);
    const x = client.x0 + 3;
    const z = client.z0 + 3;
    const { cx, cz } = chunkOf(x, z);
    syncChunks(client, { ...saved, water: [`${x},20,${z}`] }, [{ cx, cz }]);
    expect(kindOf(client, x, 20, z)).toBe('water');
    syncChunks(client, { ...saved, water: [] }, [{ cx, cz }]);
    expect(kindOf(client, x, 20, z)).toBe('air');
  });
});
