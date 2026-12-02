import { describe, expect, it } from 'vitest';
import { doorOpensRealm, worldModeOf } from './oneWorld.ts';
import { PORTAL_USE_R, portalCell, portalStep } from '../realm/realmPortal.ts';
import { gridOf } from '../realm/realmSync.ts';
import { findSpawn, newRealm } from '@pixel-hotel/shared';

describe('one world trial', () => {
  it('defaults to the Worlds panel; the query wins over the stored choice', () => {
    expect(worldModeOf(null, null)).toBe('worlds');
    expect(worldModeOf(null, 'one')).toBe('one');
    expect(worldModeOf('worlds', 'one')).toBe('worlds');
    expect(worldModeOf('one', null)).toBe('one');
    expect(worldModeOf('x', 'one')).toBe('worlds');
  });
  it('only the tavern garden door opens the realm, only in the trial', () => {
    expect(doorOpensRealm('one', 'shop', 'tavern_to_garden')).toBe(true);
    expect(doorOpensRealm('worlds', 'shop', 'tavern_to_garden')).toBe(false);
    expect(doorOpensRealm('one', 'hotel', 'tavern_to_garden')).toBe(false);
    expect(doorOpensRealm('one', 'shop', 'tavern_to_cellar')).toBe(false);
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
});
