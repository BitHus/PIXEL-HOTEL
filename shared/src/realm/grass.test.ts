import { expect, it } from 'vitest';
import { REALM_GRASS_MS, REALM_GRASS_CAP } from '../config/realm.ts';
import { decodeRealm } from './codec.ts';
import { growGrass } from './grass.ts';
import { kindOf, type RealmCell } from './grid.ts';
import { compactRealmPalette } from './paletteCompact.ts';
import { undoRealmLine } from './undo.ts';
import { placeRealmBlock, writeRealmCell } from './place.ts';
import { hitRealmBlock } from './punch.ts';
import { always, realmKit } from './testKit.ts';

const top = (p: RealmCell) => ({ ...p, n: [0, 1, 0] as [number, number, number] });

it('only a successful placement changes the grass directly underneath, including after reload', () => {
  const { s, g, ground: p } = realmKit();
  expect(placeRealmBlock(s, g, top(p), 'glass', 1, null).ok).toBe(false);
  expect(kindOf(g, p.x, p.y, p.z)).toBe('grass');
  const put = placeRealmBlock(s, g, top(p), 'stone', 1, null);
  if (!put.ok) throw Error(put.problem);
  const loaded = decodeRealm(put.state.realm);
  expect(kindOf(loaded, p.x, p.y, p.z)).toBe('t:dirt');
  expect(kindOf(loaded, p.x, p.y + 1, p.z)).toBe('stone');
  expect(growGrass(put.state.realm, loaded, 0, REALM_GRASS_MS, always(0)).realm).toBe(put.state.realm);
  const undone = undoRealmLine(put.state, loaded, [put.cell], 'stone', 2);
  const hit = hitRealmBlock(undone.state, loaded, p, 5000, 0, always(0), null, { quick: true, ground: false });
  expect(hit).toMatchObject({ kind: 'broken', block: 'dirt', drops: { gems: 0, materials: { dirt: 1 } } });
});

it('grows one at a time, skips roofs and isolated dirt, and discards excess offline time', () => {
  const { s, g, ground: p } = realmKit();
  let r = s.realm;
  const cell = (x: number, z = 0) => ({ x: p.x + x, y: p.y + 3, z: p.z + z });
  const put = (x: number, kind: string, z = 0) => { r = writeRealmCell(r, g, cell(x, z), kind); };
  put(-6, 'grass');
  for (let x = -5; x <= 6; x++) put(x, 't:dirt');
  put(-6, 'dirt', 1);
  r = writeRealmCell(r, g, { ...cell(-6, 1), y: p.y + 5 }, 'stone');
  put(-5, 'dirt', -1);
  put(4, 'dirt', 3);
  const kind = (x: number, z = 0) => kindOf(g, cell(x).x, cell(x).y, cell(x, z).z);
  expect(growGrass(r, g, 0, REALM_GRASS_MS - 1, always(0)).realm).toBe(r);
  const one = growGrass(r, g, 0, REALM_GRASS_MS, always(0));
  expect([kind(-5), kind(-4), kind(-6, 1), kind(-5, -1)]).toEqual(['grass', 't:dirt', 'dirt', 'dirt']);
  const now = REALM_GRASS_MS * 500;
  const many = growGrass(one.realm, g, one.at, now, always(0));
  expect(many.count).toBe(REALM_GRASS_CAP);
  expect(kind(4, 3)).toBe('dirt');
  expect(growGrass(many.realm, g, many.at, now, always(0)).count).toBe(0);
});

it('regrown placed dirt keeps exactly the placed dirt loot even with the luckiest seed roll', () => {
  const { s, g, ground: p } = realmKit();
  const dirt = writeRealmCell(s.realm, g, p, 'dirt');
  const grown = growGrass(dirt, g, 0, REALM_GRASS_MS, always(0)).realm;
  expect(compactRealmPalette(grown, 0).palette).toContain('dirt');
  expect(kindOf(decodeRealm(grown), p.x, p.y, p.z)).toBe('dirt@grass');
  const hit = (realm: typeof dirt) => hitRealmBlock({ ...s, realm }, decodeRealm(realm), p, 5000, 0, always(0), null, { quick: true, ground: false });
  const before = hit(dirt);
  const after = hit(grown);
  expect(after).toMatchObject({ ok: true, kind: 'broken', block: 'dirt', drops: { gems: 0 } });
  if (before.ok && before.kind === 'broken' && after.ok && after.kind === 'broken') expect(after.drops).toEqual(before.drops);
  else throw Error('expected two breaks');
  const put = placeRealmBlock({ ...s, realm: grown }, g, top(p), 'stone', 1, null);
  expect(put.ok).toBe(true);
  expect(kindOf(g, p.x, p.y, p.z)).toBe('dirt');
});

it('preserves old buried grass even while other dirt grows, and never regrows through a crop', () => {
  const { s, g, ground: p } = realmKit();
  const legacy = writeRealmCell(s.realm, g, { ...p, y: p.y + 1 }, 'stone');
  const crop = { ...p, x: p.x + 1 };
  const soil = writeRealmCell(legacy, g, crop, 'dirt');
  const ready = writeRealmCell(soil, g, { ...p, z: p.z + 1 }, 't:dirt');
  const key = [crop.x, crop.y, crop.z].join(',');
  const planted: typeof ready = { ...ready, plants: { [key]: { seed: 'turnip_seed', plantedAt: 0, readyAt: 5000 } } };
  const loaded = decodeRealm(planted);
  const result = growGrass(planted, loaded, 0, REALM_GRASS_MS * 10, always(0));
  expect(result.count).toBe(1);
  expect(kindOf(loaded, p.x, p.y, p.z)).toBe('grass');
  expect(kindOf(loaded, crop.x, crop.y, crop.z)).toBe('dirt');
  expect(result.realm.plants).toBe(planted.plants);
});
