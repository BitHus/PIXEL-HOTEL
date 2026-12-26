// 25 DEC WHERE YOU TAP, on your land: the bobber lands on the tapped water column; out of reach the avatar walks to a nearer bank first, and
// where no bank is near enough the line lands as far that way as it goes.
import { describe, expect, it } from 'vitest';
import { castBlocks, castLanding, createNewPlayer, decodeRealm, giveBasicTools, kindOf, newRealm, REALM_WATER_CAST_FAR, saveKey, seededRng, toSaveText, type RealmCell } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

describe('a cast on the land', () => {
  const surface = Array.from({ length: 20 }, (_, x) => Array.from({ length: 3 }, (_, z) => ({ x, y: 5, z }))).flat();
  const from = { x: -1, z: 1 };
  it('lands on the tapped column in reach', () => {
    for (const c of surface) if (castBlocks(from, c) <= REALM_WATER_CAST_FAR) expect(castLanding({ surface }, from, c)).toEqual(c);
  });
  it('too far = the end of the line, that way, in the same water', () => {
    const at = castLanding({ surface }, from, { x: 18, y: 5, z: 1 });
    expect(at).toEqual({ x: -1 + REALM_WATER_CAST_FAR, y: 5, z: 1 });
  });
});

describe('realmFish through the GameAPI', () => {
  it('every tapped water column of a wild world: walk once at most, then the bobber lies on the tap', async () => {
    let t = 1_000;
    const n = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true }, 'rod');
    const s = { ...n, realm: newRealm(41425, undefined, 2) };
    const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => t, seededRng(7));
    api.worlds = true;
    await api.enterRealm();
    const found = await api.seekWorld((await api.getWorlds()).offers[0]!.id);
    if (found.kind !== 'found') throw new Error(found.problem);
    await api.enterRealm(found.world.id);
    const g = decodeRealm(api.land.realm);
    const start = api.realmBody!;
    const water: RealmCell[] = [];
    for (let x = g.x0; x < g.x0 + g.w; x += 3) for (let z = g.z0; z < g.z0 + g.d; z += 3) for (let y = 1; y < 20; y++) if (kindOf(g, x, y, z) === 'water' && kindOf(g, x, y + 1, z) === 'air') water.push({ x, y, z });
    let on = 0;
    let cast = 0;
    for (const w of water.slice(0, 60)) {
      t += 60_000;
      api.realmBody = { ...start };
      let r = await api.realmFish(w);
      if (r.kind === 'walk') {
        t += 60_000;
        r = await api.realmFish(w);
        expect(r.kind, `${w.x},${w.z}: a second walk`).not.toBe('walk');
      }
      if (r.kind !== 'cast') continue;
      cast++;
      const b = r.bobber;
      const me = api.realmBody!;
      expect(castBlocks({ x: Math.floor(me.x), z: Math.floor(me.z) }, b)).toBeLessThanOrEqual(REALM_WATER_CAST_FAR);
      if (b.x === w.x && b.z === w.z) on++;
      await api.fishStop();
    }
    expect(cast, `${water.length} water, ${cast} casts, ${on} on the tap`).toBeGreaterThan(5);
    expect(on / cast, `${on} of ${cast}`).toBeGreaterThan(0.3); // the rest is open sea, farther than a line flies
  });
});
