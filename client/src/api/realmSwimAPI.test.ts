// SWIM 26 DEC through the GameAPI: a tap walks into the water, the rod goes back to the bank, and a save made in the water opens on dry ground.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, decodeRealm, fits, giveBasicTools, isSwimCell, newRealm, saveKey, seededRng, standable, swimming, toSaveText, type RealmCell } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

describe('swimming on the own land', () => {
  it('in, fishing from the water, out, and loading a save made in the water', async () => {
    let t = 1_000;
    const n = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true }, 'rod');
    const s = { ...n, realm: newRealm(7, undefined, 2) };
    const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => t, seededRng(7));
    await api.enterRealm();
    const g = decodeRealm(api.land.realm);
    const at = api.realmBody!;
    const near: RealmCell[] = [];
    for (let x = g.x0; x < g.x0 + g.w; x++) for (let z = g.z0; z < g.z0 + g.d; z++) for (let y = 1; y < 20; y++) if (isSwimCell(g, x, y, z) && Math.hypot(x - at.x, z - at.z) < 40) near.push({ x, y, z });
    near.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    let went = 0;
    let cast = 0;
    for (const w of near.filter((_, i) => i % 9 === 0).slice(0, 12)) {
      t += 60_000;
      const r = await api.realmWalk(w);
      if (!r?.reached) continue;
      went++;
      expect(swimming(g, api.realmBody!)).toBe(true);
      // the stick's report from there is taken
      const b = api.realmBody!;
      expect(await api.realmStand({ ...b })).toEqual(b);
      // the rod: first out onto a bank, then the line flies
      t += 60_000;
      const f = await api.realmFish(w);
      if (f.kind === 'walk') {
        const me = api.realmBody!;
        expect(standable(g, Math.floor(me.x), me.y, Math.floor(me.z))).toBe(true);
        t += 60_000;
        if ((await api.realmFish(w)).kind === 'cast') cast++;
        await api.fishStop();
      } else expect(f.kind).toBe('refused');
    }
    expect(went).toBeGreaterThan(5);
    expect(cast).toBeGreaterThan(2);
    // a save made while swimming
    t += 60_000;
    for (const w of near) if ((await api.realmWalk(w))?.reached) break;
    expect(swimming(g, api.realmBody!)).toBe(true);
    const again = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(api.state, t) }), () => t, seededRng(7)).api;
    await again.enterRealm();
    const b = again.realmBody!;
    expect(standable(g, Math.floor(b.x), b.y, Math.floor(b.z)) && fits(g, b.x, b.z, b.y)).toBe(true);
  });

  it('a new tap on the way starts where the doll is, not at the end of the old walk; a spot off the path is refused', async () => {
    let t = 1_000;
    const n = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true });
    const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText({ ...n, realm: newRealm(7, undefined, 2) }, 0) }), () => t, seededRng(7));
    await api.enterRealm();
    const g = decodeRealm(api.land.realm);
    const at = api.realmBody!;
    let path: RealmCell[] = [];
    for (let x = g.x0; x < g.x0 + g.w && path.length < 12; x++) for (let z = g.z0; z < g.z0 + g.d && path.length < 12; z++) for (let y = 1; y < 20; y++) {
      if (!isSwimCell(g, x, y, z) || Math.hypot(x - at.x, z - at.z) > 40) continue;
      const r = await api.realmWalk({ x, y, z });
      if (r && r.path.length >= 12) { path = r.path; break; }
    }
    expect(path.length).toBeGreaterThanOrEqual(12);
    const here = path[3]!;
    t += 100;
    const body = { x: here.x + 0.5, y: here.y, z: here.z + 0.5 };
    const end = api.realmBody!;
    expect(await api.realmStand({ x: end.x + 30, y: end.y, z: end.z })).toEqual(end);
    expect(await api.realmStand(body)).toEqual(body);
    expect((await api.realmWalk(path[0]!))!.path[0]).toEqual(here);
  });
});
