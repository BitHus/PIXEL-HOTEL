// GEN 2 PIECES (3D): every island piece kind has a template; a whole island costs a handful of instanced meshes; gen 1 draws nothing.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { decodeRealm, newRealm, realmPiecesStanding } from '@pixel-hotel/shared';
import { pieceTemplate, RealmPieces3d } from './realmPieces3d.ts';

describe('realm pieces 3D', () => {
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
    expect(v.stats()).toEqual({ pieces: 0, meshes: 0 });
  });
});
