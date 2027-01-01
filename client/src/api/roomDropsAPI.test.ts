// ROOM DROPS through the GameAPI (LocalGameAPI): a broken block pops its items on the floor, the avatar's magnet takes them on the
// drops step; the player drops an item and takes it back after the owner delay; the drops are saved with the room.
import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS, DROP_OWNER_DELAY_MS, applyChange, createNewPlayer, readSave, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { ledgerMaterials } from '../../../shared/src/testState.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1000;
const clock = (): number => t;

function open() {
  const s0 = createNewPlayer(undefined, 0);
  const s: GameState = { ...applyChange(s0, { reason: 'debug', materials: { dirt: 30 } }, 0)!, playerCreated: true };
  const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
  return { s, storage, api: LocalGameAPI.open(storage, clock, seededRng(4)).api };
}

/** Steps the drops for ms in 100 ms clock steps. */
async function steps(api: LocalGameAPI, ms: number) {
  const picked: number[] = [];
  let full = false;
  for (let k = 0; k < ms; k += 100) {
    t += 100;
    const v = await api.stepRoomDrops();
    picked.push(...v.picked.map((d) => d.id));
    full ||= v.bagFull;
  }
  return { picked, full };
}

describe('room drops through the GameAPI', () => {
  it('a broken block drops on the floor, then flies into the bag when the avatar is near', async () => {
    t = 1000;
    const { s, api, storage } = open();
    await api.enterRoom(s.player.hotelRoomId);
    const c = 9;
    const r = 9;
    // Place and break until something drops (each part of a break is its own roll).
    let lying: NonNullable<GameState['rooms'][number]['drops']> = [];
    for (let i = 0; i < 30 && lying.length === 0; i++) {
      let put = await api.placeBlock(c, r, 'dirt');
      if (put.kind === 'walk') {
        t += 10_000; // the avatar walks closer
        put = await api.placeBlock(c, r, 'dirt');
      }
      expect(put.kind).toBe('placed');
      let res = await api.hitBlock(c, r);
      while (res.kind === 'cracked' || (res.kind === 'refused' && res.problem === 'cooldown')) {
        t += BLOCK_HIT_COOLDOWN_MS;
        res = await api.hitBlock(c, r);
      }
      expect(res.kind).toBe('broken');
      if (res.kind !== 'broken') return;
      expect(res.gains.filter((g) => g.itemId !== 'gems')).toEqual([]); // nothing in the bag at the break
      lying = res.room.drops ?? [];
      t += BLOCK_HIT_COOLDOWN_MS;
    }
    expect(lying.length).toBeGreaterThan(0);
    // No pagehide, timer or explicit save. The break and all its piles must already be durable.
    const reloaded = readSave(storage.data.get(saveKey())!);
    expect(reloaded.ok && reloaded.state.rooms.find(room => room.id === s.player.hotelRoomId)?.drops).toEqual(lying);
    expect(reloaded.ok && reloaded.state.player.materials).toEqual(api.snapshot().player.materials);
    const bagDirt = api.snapshot().player.materials.dirt ?? 0;
    // Walk onto them: the magnet takes them.
    await api.walk({ x: lying[0]!.x, y: lying[0]!.y + 32 });
    const got = await steps(api, 6000);
    expect(got.picked.sort()).toEqual(lying.map((d) => d.id).sort());
    const snap = api.snapshot();
    const dirtBack = lying.filter((d) => d.item === 'dirt').reduce((a, d) => a + d.qty, 0);
    expect(snap.player.materials.dirt ?? 0).toBe(bagDirt + dirtBack);
    expect(ledgerMaterials(snap).dirt ?? 0).toBe(snap.player.materials.dirt ?? 0);
    expect((await api.getRoom(s.player.hotelRoomId))?.drops ?? []).toHaveLength(0);
  });

  it('drops an item at the feet, keeps it on the floor (and in the save) during the owner delay, then takes it back', async () => {
    t = 50_000;
    const { s, api, storage } = open();
    await api.enterRoom(s.player.hotelRoomId);
    expect(await api.dropItem('dirt', 31)).toEqual({ ok: false, problem: 'not_enough' });
    const r = await api.dropItem('dirt', 5);
    expect(r.ok).toBe(true);
    expect(api.snapshot().player.materials.dirt).toBe(25);
    const again = LocalGameAPI.open(storage, clock, seededRng(4)).api;
    expect((await again.getRoom(s.player.hotelRoomId))?.drops?.[0]).toMatchObject({ item: 'dirt', qty: 5, by: 'player' });
    const soon = await steps(api, DROP_OWNER_DELAY_MS - 200);
    expect(soon.picked).toHaveLength(0);
    expect((await steps(api, 1500)).picked).toHaveLength(0); // it lies beside them: standing still never takes it back
    if (r.ok) await api.walk({ x: r.drop.x, y: r.drop.y });
    const later = await steps(api, 3000);
    expect(later.picked).toHaveLength(1);
    expect(api.snapshot().player.materials.dirt).toBe(30);
  });
});
