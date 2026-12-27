import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SAVE_VERSION } from './config.ts';
import { fuzzParams } from './fuzz.ts';
import { createNewPlayer } from './newPlayer.ts';
import { REALM_CHUNK } from './config/realm.ts';
import { decodeRealm } from './realm/codec.ts';
import { kindOf } from './realm/grid.ts';
import { writeRealmCell } from './realm/place.ts';
import { readSave, toSaveText } from './save.ts';
import type { GameState } from './gameState.ts';
import { giveBasicTools } from './toolNeed.ts';

const base = (): GameState => giveBasicTools({ ...createNewPlayer(undefined, 1000), playerCreated: true }); // TOOLS 21 DEC: an old save gets them on load

/** A good save with one thing broken, optionally claiming to be an older version. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function broken(change: (s: any) => void, version = SAVE_VERSION): string {
  const file = JSON.parse(toSaveText(base(), 1000));
  file.version = version;
  change(file.state);
  return JSON.stringify(file);
}

function loaded(text: string) {
  const r = readSave(text);
  if (!r.ok) throw new Error(r.problem);
  return r;
}

describe('SAFE LOAD: readSave with broken input', () => {
  it('drops a piece of an unknown furniture type; what stood on it goes to the bag', () => {
    const bar = base().items.find((i) => base().items.some((r) => r.onItemUid === i.uid))!;
    const rider = base().items.find((i) => i.onItemUid === bar.uid)!;
    const r = loaded(broken((s) => (s.items.find((i: { uid: number }) => i.uid === bar.uid).typeId = 'no_such_thing')));
    expect(r.dropped).toBe(1);
    expect(r.state.items.some((i) => i.uid === bar.uid)).toBe(false);
    expect(r.state.items.find((i) => i.uid === rider.uid)).toMatchObject({ roomId: null, onItemUid: null });
  });

  it('drops null guests, mess, taps and items', () => {
    const r = loaded(
      broken((s) => {
        s.tavern.guests = [null];
        s.tavern.mess = [null];
        s.tavern.taps = [null];
        s.items.push(null);
      }),
    );
    expect(r.dropped).toBe(4);
    expect(r.state.tavern.guests).toEqual([]);
    expect(r.state.items).toEqual(base().items);
  });

  it('drops unreadable blocks and plants, keeps the good block under them', () => {
    const r = loaded(
      broken((s) => {
        s.rooms[0].blocks = { '1,1': [{ id: 'dirt', hits: 0, hitAt: 0 }, null], '2,2': [{ id: 'nope' }] };
        s.rooms[0].plants = { '3,3': null };
      }),
    );
    expect(r.state.rooms[0]!.blocks).toEqual({ '1,1': [{ id: 'dirt', hits: 0, hitAt: 0 }] });
    expect(r.state.rooms[0]!.plants).toEqual({});
    expect(r.dropped).toBe(3);
  });

  it('does not throw where a migration used to (null item at v13, null room at v43)', () => {
    expect(() => readSave(broken((s) => (s.items = [null]), 13))).not.toThrow();
    expect(readSave(broken((s) => (s.rooms = [null]), 43))).toMatchObject({ ok: false });
  });

  it('refuses a save whose home room was one of the dropped entries', () => {
    expect(readSave(broken((s) => (s.rooms = s.rooms.map((x: { id: number }) => (x.id === s.player.shopRoomId ? null : x)))))).toMatchObject({ ok: false, problem: 'invalid' });
  });

  it('a good save is untouched', () => {
    const r = loaded(toSaveText(base(), 1000));
    expect(r.dropped).toBe(0);
    expect(r.state).toEqual(JSON.parse(JSON.stringify(base())));
  });

  it('never throws, whatever one value in the save is replaced by, at any version (seeded fuzz)', { timeout: 60_000 }, () => {
    const good = JSON.parse(toSaveText(base(), 1000));
    const junk = fc.oneof(fc.constant(null), fc.constant([]), fc.constant([null]), fc.constant({}), fc.integer(), fc.string(), fc.constant('no_such'), fc.jsonValue());
    fc.assert(
      fc.property(fc.array(fc.nat(1000), { minLength: 1, maxLength: 6 }), junk, fc.integer({ min: 1, max: SAVE_VERSION }), (path, value, version) => {
        const file = JSON.parse(JSON.stringify(good));
        file.version = version;
        let node: Record<string, unknown> = file;
        let key = 'state';
        for (const step of path) {
          const child = node[key];
          if (typeof child !== 'object' || child === null) break;
          const keys = Object.keys(child);
          if (keys.length === 0) break;
          node = child as Record<string, unknown>;
          key = keys[step % keys.length]!;
        }
        node[key] = value;
        readSave(JSON.stringify(file));
      }),
      fuzzParams(60),
    );
  });
});

describe('CLAW 10 DEC: placed pieces nothing can draw come back to the bag, uids stay unique', () => {
  const prize = (uid: number, roomId: number | null, onItemUid: number | null = null) => ({ uid, typeId: 'claw_plush_mouse', ownerId: 1, roomId, x: 200, y: 300, facing: 'down', onItemUid, rot: 45 });
  it('a piece in a room that does not exist goes to the bag (same uid, nothing dropped)', () => {
    const uid = base().nextUid;
    const r = loaded(broken((s) => s.items.push(prize(uid, 999))));
    expect(r.dropped).toBe(0);
    const it = r.state.items.find((i) => i.uid === uid)!;
    expect(it).toMatchObject({ typeId: 'claw_plush_mouse', roomId: null, x: 0, y: 0, onItemUid: null });
    expect(it.rot).toBeUndefined();
  });
  it('a piece on a top that is gone or in another room goes to the bag; a good rider stays', () => {
    const s0 = base();
    const shop = s0.player.shopRoomId;
    const bar = s0.items.find((i) => i.roomId === shop && i.typeId === 'bar')!;
    const uid = s0.nextUid;
    const hotel = s0.rooms.find((rm) => rm.kind === 'hotel')!.id;
    const r = loaded(broken((s) => s.items.push(prize(uid, shop, 99999), prize(uid + 1, hotel, bar.uid), prize(uid + 2, shop, bar.uid))));
    expect(r.state.items.find((i) => i.uid === uid)!.roomId).toBeNull();
    expect(r.state.items.find((i) => i.uid === uid + 1)!.roomId).toBeNull();
    expect(r.state.items.find((i) => i.uid === uid + 2)).toMatchObject({ roomId: shop, onItemUid: bar.uid });
  });
  it('a uid used twice: the later copy gets a fresh uid above all others; nextUid is never at or below a used uid', () => {
    const s0 = base();
    const r = loaded(broken((s) => {
      s.items.push(prize(s0.items[0]!.uid, null));
      s.nextUid = 3;
    }));
    const uids = r.state.items.map((i) => i.uid);
    expect(new Set(uids).size).toBe(uids.length);
    expect(r.state.nextUid).toBeGreaterThan(Math.max(...uids));
    expect(r.state.items.filter((i) => i.typeId === 'claw_plush_mouse')).toHaveLength(1);
    expect(r.state.items.length).toBe(s0.items.length + 1);
  });
  it('a good save comes back unchanged', () => {
    expect(loaded(toSaveText(base(), 1000)).state).toEqual(base());
  });
});

describe('27 DEC: one damaged piece of the home land never costs the whole land', () => {
  const land = (change: (r: any) => void): string => // eslint-disable-line @typescript-eslint/no-explicit-any
    broken((s) => {
      const g = decodeRealm(s.realm);
      const a = { x: 2, y: 20, z: 2 };
      const b = { x: REALM_CHUNK + 2, y: 20, z: 2 };
      s.realm = writeRealmCell(writeRealmCell(s.realm, g, a, 'planks'), g, b, 'planks');
      s.realm.plants = { '2,20,2': { seed: 'turnip_seed', plantedAt: 0, readyAt: 1 } };
      change(s.realm);
    });
  const at = (r: ReturnType<typeof loaded>, x: number) => kindOf(decodeRealm(r.state.realm), x, 20, 2);

  it('a chunk that cannot be read goes back to bare ground; the other chunks, the plants and the seed stay', () => {
    const good = loaded(land(() => {}));
    expect([good.dropped, at(good, 2), at(good, REALM_CHUNK + 2)]).toEqual([0, 'planks', 'planks']);
    for (const bad of ['nonsense!', '.5', 7, null]) {
      const r = loaded(land((realm) => (realm.chunks['1,0'] = bad)));
      expect(at(r, 2)).toBe('planks');
      expect(r.state.realm.plants['2,20,2']?.seed).toBe('turnip_seed');
      expect(r.state.realm.seed).toBe(good.state.realm.seed);
      expect(r.dropped).toBe(1); // counted: the loader keeps the old text
    }
    expect(at(loaded(land((realm) => (realm.chunks['99,0'] = '.5'))), 2)).toBe('planks');
  });
  it('damaged cracks or a damaged spawn cost only themselves', () => {
    for (const key of ['cracks', 'spawn']) {
      const r = loaded(land((realm) => (realm[key] = 5)));
      expect(at(r, 2)).toBe('planks');
      expect(r.dropped).toBe(1);
    }
  });
});
