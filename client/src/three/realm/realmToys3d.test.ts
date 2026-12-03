import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { changedChunks, newRealm, topSolid, writeRealmCell, type RealmCell } from '@pixel-hotel/shared';
import { gridOf, syncChunks } from './realmSync.ts';
import { RealmToys3d } from './realmToys3d.ts';

/** TESTER 3 DEC B 4: toys placed 7+ cells from home must reach the client's toy list through the same path a tap takes
 *  (api writes the saved realm -> refresh(changed) -> syncChunks -> toys.set), for any distance and chunk. */
describe('toy blocks far from home', () => {
  it('a song block, a spring cushion and a call bell at 7 to 11 cells are all listed after the sync', () => {
    const realm0 = newRealm(4242);
    const server = gridOf(realm0); // the API's cache
    const client = gridOf(realm0); // realm3d's own grid
    const toys = new RealmToys3d(new THREE.Scene());
    toys.set(client);
    expect(toys.list()).toEqual([]);
    let realm = realm0;
    const want: { use: string; cell: RealmCell }[] = [];
    const kinds = [['song_block', 'song'], ['spring_cushion', 'spring'], ['call_bell', 'bell']] as const;
    // The land is a window (size 24) round the middle: 7 to 11 cells out is the far part of it.
    const spots = [[7, 0], [-9, 8], [10, -11], [3, 9]] as const;
    let i = 0;
    for (const [dx, dz] of spots) {
      const [kind, use] = kinds[i++ % 3]!;
      const x = Math.floor(server.w / 2) + dx;
      const z = Math.floor(server.d / 2) + dz;
      const y = topSolid(server, x, z) + 1;
      const cell = { x, y, z };
      realm = writeRealmCell(realm, server, cell, kind);
      syncChunks(client, realm, changedChunks(cell));
      toys.set(client);
      want.push({ use, cell });
    }
    const got = toys.list();
    expect(got.length).toBe(want.length);
    for (const w of want) expect(got.some((t) => t.use === w.use && t.x === w.cell.x && t.y === w.cell.y && t.z === w.cell.z)).toBe(true);
  });
});
