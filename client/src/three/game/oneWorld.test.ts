import { describe, expect, it } from 'vitest';
import { doorOpensRealm, landDoorOn, nearRealmDoor, worldModeOf } from './oneWorld.ts';
import { PORTAL_USE_R, portalCell, portalStep, sameTerrain } from '../realm/realmPortal.ts';
import { gridOf } from '../realm/realmSync.ts';
import { BUILD_CELL, DOOR_PRELOAD_CELLS, LAND_DOOR_ENABLED, findSpawn, newRealm } from '@pixel-hotel/shared';

describe('one world trial', () => {
  it('defaults to the Worlds panel; the query wins over the stored choice', () => {
    expect(worldModeOf(null, null)).toBe('worlds');
    expect(worldModeOf(null, 'one')).toBe('one');
    expect(worldModeOf('worlds', 'one')).toBe('worlds');
    expect(worldModeOf('one', null)).toBe('one');
    expect(worldModeOf('x', 'one')).toBe('worlds');
  });
  it('only the tavern garden door opens the realm: for everyone while LAND_DOOR_ENABLED, else only in the trial', () => {
    expect(doorOpensRealm('one', 'shop', 'tavern_to_garden', false)).toBe(true);
    expect(doorOpensRealm('worlds', 'shop', 'tavern_to_garden', false)).toBe(false);
    expect(doorOpensRealm('one', 'hotel', 'tavern_to_garden', false)).toBe(false);
    expect(doorOpensRealm('one', 'shop', 'tavern_to_cellar', false)).toBe(false);
  });
  it('FH-B: the garden door opens your land for everyone (kill switch LAND_DOOR_ENABLED)', () => {
    expect(LAND_DOOR_ENABLED).toBe(true);
    expect(landDoorOn('worlds')).toBe(true);
    expect(landDoorOn('worlds', false)).toBe(false);
    expect(landDoorOn('one', false)).toBe(true);
    expect(doorOpensRealm('worlds', 'shop', 'tavern_to_garden')).toBe(true);
    expect(doorOpensRealm('worlds', 'shop', 'tavern_to_cellar')).toBe(false);
    expect(doorOpensRealm('worlds', 'shop', 'tavern_to_suite')).toBe(false);
    expect(doorOpensRealm('worlds', 'hotel', 'tavern_to_garden')).toBe(false);
  });
  it('the portal fires once, then waits until the avatar left', () => {
    const p = { x: 5, y: 3, z: 5 };
    let s = portalStep(true, { x: 5.5, y: 3, z: 5.5 }, p);
    expect(s).toEqual({ armed: false, fire: true });
    s = portalStep(s.armed, { x: 5.5, y: 3, z: 5.5 }, p);
    expect(s.fire).toBe(false);
    s = portalStep(s.armed, { x: 5.5 + PORTAL_USE_R + 1, y: 3, z: 5.5 }, p);
    expect(s.armed).toBe(true);
    expect(portalStep(true, { x: 5.5, y: 6, z: 5.5 }, p).fire).toBe(false);
  });
  it('a real realm has a portal cell two or more cells from the spawn, on a standable top', () => {
    const state = newRealm(12345);
    const g = gridOf(state);
    const spawn = findSpawn(g);
    const c = portalCell(g, spawn);
    expect(c).not.toBeNull();
    expect(Math.max(Math.abs(c!.x - spawn.x), Math.abs(c!.z - spawn.z))).toBeGreaterThanOrEqual(2);
  });
  it('WG3: the land is prepared within DOOR_PRELOAD_CELLS cells of the land door, never without a door', () => {
    const spot = { x: 100, y: 40 };
    expect(nearRealmDoor({ x: 100, y: 40 + DOOR_PRELOAD_CELLS * BUILD_CELL }, spot)).toBe(true);
    expect(nearRealmDoor({ x: 100, y: 41 + DOOR_PRELOAD_CELLS * BUILD_CELL }, spot)).toBe(false);
    expect(nearRealmDoor({ x: 100, y: 40 }, null)).toBe(false);
  });
  it('WG3: prepared terrain is reused only for the same terrain', () => {
    const a = newRealm(7);
    expect(sameTerrain(a, a)).toBe(true);
    const spawned = { ...a, spawn: { x: 1, y: 2, z: 3 } };
    expect(sameTerrain(a, spawned)).toBe(true); // the first-entry spawn changes nothing drawn
    const copy = JSON.parse(JSON.stringify(a)) as typeof a;
    expect(sameTerrain(a, copy)).toBe(true);
    expect(sameTerrain(a, { ...copy, chunks: { ...copy.chunks, '0,0': 'x' } })).toBe(false);
    expect(sameTerrain(a, { ...copy, palette: [...copy.palette, 'brick'] })).toBe(false);
    expect(sameTerrain(a, newRealm(8))).toBe(false);
  });
});
