// GEN 2 PIECES (3D): every island piece kind has a template; a whole island costs a handful of instanced meshes; gen 1 draws nothing.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { decodeRealm, meadowPieces, midwinterLanternSpots, naturalLand, newRealm, R_AIR, R_STONE, realmPiecesStanding, setCell } from '@pixel-hotel/shared';
import { calmMeadow, pathStones } from './landWelcome.ts';
import { pieceChunks, pieceTemplate, RealmPieces3d } from './realmPieces3d.ts';

describe('realm pieces 3D', () => {
  it('clears meadow details for builds and crops without adding interactive pieces', () => {
    const r = naturalLand(newRealm(41425, undefined, 2));
    const g = decodeRealm(r);
    const view = new RealmPieces3d(new THREE.Scene());
    const spots = midwinterLanternSpots(g);
    const edge = pathStones(g, r, spots); // WARM LAND 23 DEC: stones along the path, a calm building middle
    const meadow = [...edge, ...calmMeadow(g, meadowPieces(g, r, [...spots, ...edge]))];
    expect(meadow.some(p => p.kind === 'tuft')).toBe(true);
    expect(meadow.some(p => p.kind === 'pebbles')).toBe(true);
    expect(meadow.some(p => spots.some(s => s.x === p.x && s.z === p.z))).toBe(false);
    const p = meadow[0]!;
    view.set(g, r);
    const full = view.stats();
    expect(full.pieces).toBe(realmPiecesStanding(g).length + meadow.length);
    expect(full.meshes).toBeLessThanOrEqual(8);
    setCell(g, p.x, p.y, p.z, R_STONE);
    view.set(g, r);
    expect(view.stats().pieces).toBe(full.pieces - 1);
    setCell(g, p.x, p.y, p.z, R_AIR);
    view.set(g, r);
    expect(view.stats().pieces).toBe(full.pieces);
    r.plants[`${p.x},${p.y - 1},${p.z}`] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 2 };
    view.set(g, r);
    expect(view.stats().pieces).toBe(full.pieces - 1);
  });

  it('draws every standing piece of a gen 2 island in at most 8 instanced meshes, and nothing on gen 1', () => {
    const realm = newRealm(4242, undefined, 2);
    const scene = new THREE.Scene();
    const v = new RealmPieces3d(scene);
    const g = decodeRealm(realm);
    for (const p of realmPiecesStanding(g)) expect(pieceTemplate(p.kind), p.kind).not.toBeNull();
    v.set(g);
    const st = v.stats();
    expect(st.pieces).toBe(realmPiecesStanding(g).length);
    expect(st.pieces).toBeGreaterThan(10);
    expect(st.meshes).toBeLessThanOrEqual(8);
    v.set(g); // unchanged: kept
    expect(v.stats().meshes).toBe(st.meshes);
    v.set(decodeRealm(newRealm(4242, undefined, 1)));
    expect(v.stats()).toEqual({ pieces: 0, meshes: 0, drawn: 0 });
  });

  it('G2-1: cull() keeps only the pieces of chunks the view needs, in the same meshes', () => {
    const g = decodeRealm(newRealm(4242, undefined, 2));
    const list = realmPiecesStanding(g);
    const v = new RealmPieces3d(new THREE.Scene());
    v.set(g);
    expect(v.stats().drawn).toBe(list.length);
    const meshes = v.stats().meshes;
    const chunks = pieceChunks(list);
    expect([...chunks.values()].reduce((a, c) => a + c.pieces.length, 0)).toBe(list.length);
    // Only the chunk of the first piece is needed.
    const first = list[0]!;
    const k = `${Math.floor(first.x / 16)},${Math.floor(first.z / 16)}`;
    const own = chunks.get(k)!;
    expect(own.box.containsPoint(new THREE.Vector3(first.x + 0.5, first.y + 0.5, first.z + 0.5))).toBe(true);
    v.cull((box) => box.equals(own.box));
    expect(v.stats().drawn).toBe(own.pieces.length);
    expect(v.stats().meshes).toBe(meshes);
    const counted = v.group.children.reduce((a, c) => a + ((c as THREE.InstancedMesh).count > 0 ? 1 : 0), 0);
    expect(counted).toBeGreaterThan(0);
    v.cull(() => false);
    expect(v.stats().drawn).toBe(0);
    expect(v.group.children.every((c) => !c.visible)).toBe(true);
    v.cull(() => true);
    expect(v.stats().drawn).toBe(list.length);
  });
});
