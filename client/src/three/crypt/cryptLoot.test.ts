import { DUNGEON_BLOCK, firstSurprisePending, runChestLine, newRun, step, type RunBag } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { tripCard } from '../core/tripCard3d.ts';
import { bossBankedText, cryptEntryPlayer, cryptLootLines, cryptTripBag, roomClearText, stairHint, showPaidLoot } from './cryptLoot.ts';

const empty: RunBag = { slots: [], gold: 0, gems: 0 };
const loot: RunBag = { slots: [{ kind: 'material', id: 'crystal', qty: 1 }], gold: 2, gems: 7 };

describe('crypt loot after the king', () => {
  it('shows ordinary stairs odds when the first crypt chest is still closed', () => {
    const entry = cryptEntryPlayer({ wardrobe: {}, seen: {}, closedFinds: [{ id: 1, source: 'run_chest', tier: 'bronze', roll: 1, first: true }] });
    const run = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0 });
    expect(runChestLine(run, firstSurprisePending(entry, 'crypt'))).toContain('%');
  });

  it('scatters paid loot together and skips loot that was already on the ground', () => {
    const visualAt = { x: 2 * DUNGEON_BLOCK, y: 3 * DUNGEON_BLOCK };
    const spawn = vi.fn();
    const money = vi.fn();
    showPaidLoot(spawn, money, [
      { t: 'loot', item: 'bone', qty: 1 },
      { t: 'loot', item: 'crystal', qty: 2, rank: 'rare', visualAt },
      { t: 'gem_pickup', id: 1, qty: 6, visualAt },
      { t: 'gem_pickup', id: 2, qty: 10 },
    ]);
    expect(spawn).toHaveBeenCalledExactlyOnceWith([{ itemId: 'crystal', qty: 2, rank: 'rare' }], { x: 2, y: 0, z: 3 });
    expect(money, 'money is no jewel').toHaveBeenCalledExactlyOnceWith(2, 3, 6);
  });
  it('names the shield only for a clean room', () => {
    expect(roomClearText(true)).toBe('Untouched! +Shield');
    expect(roomClearText(undefined)).toBe('Room clear');
  });

  it('reads the actual kill and banking events from one finishing hit', () => {
    const r = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0, fight2: true });
    const king = { ...r.enemies[0]!, kind: 'bone_king' as const, hp: 1, x: r.player.x + 1, y: r.player.y };
    const result = step({ ...r, enemies: [king] }, [{ t: 'attack', id: king.id }], 0, () => 0);
    expect(result.bossDefeated).toBe(true);
    expect(result.events).toContainEqual({ t: 'boss_banked' });
    expect(bossBankedText('King', result.events)).toContain('Throne piece');
  });

  it('names the rarest boss find, ignoring earlier and later loot', () => {
    const kill = { t: 'kill', kind: 'bone_king', enemyId: 1, xp: 20, mimic: false } as const;
    const heart = { t: 'loot', item: 'kings_heart', qty: 1, rank: 'legendary' } as const;
    const piece = { t: 'loot', item: 'throne_piece', qty: 2, rank: 'ultra_rare' } as const;
    const bank = { t: 'boss_banked' } as const;
    expect(bossBankedText('King', [heart, kill, piece, { t: 'loot', item: 'royal_bone', qty: 1 }, bank, heart]))
      .toBe('King falls! 2 × Throne piece. Your bag is safe.');
    expect(bossBankedText('King', [kill, piece, heart, bank])).toContain("King's heart");
    expect(bossBankedText('King', [kill, piece, { t: 'loot', item: 'crown_shard', qty: 1, rank: 'ultra_rare' }, bank])).toContain('Crown shard');
    expect(bossBankedText('King', [heart, bank])).toBe('King falls! Your bag is safe.');
  });

  it('never reveals an unseen exit or counts secured loot as carried', () => {
    const last = { bag: empty, banked: loot, floor: 3, maxFloors: 3 };
    expect(stairHint(last, false)).toBe('');
    expect(stairHint(last, true)).toBe('Exit');
    expect(stairHint({ ...last, bag: { ...empty, gold: 1 } }, true)).toBe('Exit · keep bag');
    expect(stairHint({ ...last, floor: 2 }, true)).toBe('');
    expect(stairHint({ ...last, floor: 2, bag: loot }, true)).toBe('Leave or go deeper');
  });

  it('uses the ordinary bag before banking and shows secured coins even without items', () => {
    const run = { bag: loot, banked: empty };
    expect(cryptLootLines(run)).toBeUndefined();
    expect(cryptTripBag(run)).toBe(loot);
    expect(cryptLootLines({ bag: empty, banked: { ...empty, gems: 1 } })).toEqual(['Secured · 0 slots · 1 gem', 'At risk · 0 slots · 0 gems']);
  });

  it('retains the goal after banking and counts later finds once without changing either bag', () => {
    const card = tripCard({ materials: { wood: 2 }, gear: [], unlockedStyles: [] }, 'crypt');
    const before = card.hudLine(loot);
    expect(card.hudLine(cryptTripBag({ bag: empty, banked: loot }))).toBe(before);
    const bag: RunBag = { slots: [{ kind: 'material', id: 'sticky_core', qty: 1 }], gold: 1, gems: 0 }; // the lantern part still missing
    const run = { bag, banked: loot };
    const combined = cryptTripBag(run);
    expect(card.hudLine(combined)).toContain('all 4 parts');
    expect(card.exitNotes(combined, true).join(' ')).toContain('Total haul is worth');
    expect(cryptLootLines(run)).toEqual(['Secured · 1 slot · 9 gems', 'At risk · 1 slot · 1 gem']);
    expect(combined).toEqual({ slots: [...loot.slots, ...bag.slots], gold: 3, gems: 7 });
  });
});
