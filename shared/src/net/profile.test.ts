import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { START_LOOK } from '../config.ts';
import { FISH_TYPES } from '../fish.ts';
import type { GameState } from '../gameState.ts';
import { createNewPlayer } from '../newPlayer.ts';
import {
  achievementText, buildPublicProfile, parsePublicProfile, PROFILE_ACHIEVEMENTS_MAX, profileAchievements, rankTitle, wornPieces,
} from './profile.ts';

const SECRET_NAME = 'Zorblax Realname';
const SECRET_INN = 'Secretinn Hollow';

/** A save full of private things: a real-looking display name, a tavern name, a fat wallet, items, ledger. */
function richState(gems = 987_654, gold = 4_321): GameState {
  const s = createNewPlayer(undefined, 0);
  return {
    ...s,
    playerCreated: true,
    look: { ...START_LOOK, top: 'jerkin', bottoms: 'kilt' },
    player: {
      ...s.player,
      name: SECRET_NAME,
      innName: SECRET_INN,
      wallet: { gold, gems },
      materials: { ...s.player.materials, wood: 777 },
      wardrobe: { ...s.player.wardrobe, jerkin: 3, kilt: 2 },
      mineDeepest: 7,
      fishRecords: { [FISH_TYPES[0]!.id]: { cm: 14.4, g: 50, at: 1 }, [FISH_TYPES[2]!.id]: { cm: 23.6, g: 120, at: 2 } },
      dailyCrypt: { day: 20_000, clears: 4 },
      seen: { ...s.player.seen, 'enemy:bone_king': { count: 1, firstSeenAt: 1 } },
    },
    tavern: { ...s.tavern, renown: 700 },
  };
}

describe('public profile (F8 player card)', () => {
  it('carries only the whitelisted keys; nothing private (display name, tavern name, wallet, items) leaks', () => {
    const p = buildPublicProfile('Ann Pub', richState(), null, true)!;
    expect(Object.keys(p).sort()).toEqual(['achievements', 'look', 'name', 'renownRank', 'room', 'title']);
    expect(p.title).toBe('kingsbane'); // D24: the Bone King felled (rare) beats depth 7 (rare, later in the data)
    const json = JSON.stringify(p);
    for (const secret of [SECRET_NAME, SECRET_INN, '987654', '4321', '777', 'wallet', 'gems', 'gold', 'ledger', 'wardrobe', 'items', 'inventory']) {
      expect(json).not.toContain(secret);
    }
    expect(p.name).toBe('Ann Pub');
    expect(p.renownRank).toBe(2);
    expect(rankTitle(p.renownRank)).toBe('Warm stop');
  });

  it('property: for any wallet, materials and names the profile JSON is the same (no private field shapes it)', () => {
    const base = JSON.stringify(buildPublicProfile('Ann Pub', richState(1, 1), null, false));
    fc.assert(
      fc.property(fc.nat(10_000_000), fc.nat(10_000_000), fc.string({ maxLength: 16 }), fc.string({ maxLength: 16 }), (gems, gold, name, inn) => {
        const s = richState(gems, gold);
        const st = { ...s, player: { ...s.player, name, innName: inn } };
        expect(JSON.stringify(buildPublicProfile('Ann Pub', st, null, false))).toBe(base);
      }),
      { numRuns: 60 },
    );
  });

  it('the live look wins over the saved one; a bad look is refused; extra look keys are dropped', () => {
    const live = { ...START_LOOK, hat: undefined, secret: 'x' } as unknown as typeof START_LOOK;
    const p = buildPublicProfile('Ann Pub', richState(), live, false)!;
    expect(p.look.top).toBe(START_LOOK.top);
    expect(JSON.stringify(p.look)).not.toContain('secret');
    expect(buildPublicProfile('Ann Pub', null, null, false)).toBeNull();
    expect(buildPublicProfile('Ann Pub', null, { ...START_LOOK }, false)).toEqual({ name: 'Ann Pub', look: { ...START_LOOK }, renownRank: 0, achievements: [], room: false });
  });

  it('achievements: derived, most telling first, at most 3, worded from data', () => {
    const a = profileAchievements(richState());
    expect(a.length).toBe(PROFILE_ACHIEVEMENTS_MAX);
    expect(a.map((x) => x.kind)).toEqual(['book', 'mine', 'catch']);
    expect(a[2]).toEqual({ kind: 'catch', fish: FISH_TYPES[2]!.id, cm: 24 });
    expect(achievementText(a[1]!)).toBe('Mine depth 7 reached');
    expect(achievementText({ kind: 'daily', clears: 1 })).toBe("Cleared Today's Crypt");
    const fresh = createNewPlayer(undefined, 0);
    expect(profileAchievements({ ...fresh, player: { ...fresh.player, seen: {} } })).toEqual([]);
  });

  it('L2e S3: landing the Old One leads the card; an old client skips nothing it knows', () => {
    const s = richState();
    const a = profileAchievements({ ...s, player: { ...s.player, bigCatch: { claimed: [1, 2], landed: 2 } } });
    expect(a[0]).toEqual({ kind: 'oldone', times: 2 });
    expect(a.length).toBe(PROFILE_ACHIEVEMENTS_MAX);
    expect(achievementText({ kind: 'oldone', times: 1 })).toBe('Helped land the Old One');
    expect(achievementText({ kind: 'oldone', times: 2 })).toBe('Helped land the Old One 2 times');
  });

  it('worn pieces: hat, outer, top, bottoms named with their rank; hair left out', () => {
    const w = wornPieces({ ...START_LOOK, top: 'jerkin', bottoms: 'kilt' });
    expect(w.map((x) => x.slot)).toEqual(['top', 'bottoms']);
    expect(w[0]).toEqual({ slot: 'top', id: 'jerkin', name: 'Leather jerkin', rank: 'rare' });
  });

  it('parsePublicProfile: a clean copy; bad names, looks, ranks and achievements refused or skipped', () => {
    const p = buildPublicProfile('Ann Pub', richState(), null, true)!;
    expect(parsePublicProfile(JSON.parse(JSON.stringify({ ...p, gems: 5 })))).toEqual(p);
    expect(parsePublicProfile({ ...p, name: '<b>x</b>' })).toBeNull();
    expect(parsePublicProfile({ ...p, renownRank: 99 })).toBeNull();
    expect(parsePublicProfile({ ...p, look: { ...p.look, top: 'nope' } })).toBeNull();
    expect(parsePublicProfile({ ...p, room: 'yes' })).toBeNull();
    const odd = parsePublicProfile({ ...p, achievements: [{ kind: 'catch', fish: 'evil', cm: 3 }, { kind: 'bio', text: 'hi' }, { kind: 'king' }] })!;
    expect(odd.achievements).toEqual([{ kind: 'king' }]);
    expect(parsePublicProfile({ ...p, name: 'Åsa 2' })?.name).toBe('Åsa 2');
    // D24: a known title id is kept, an unknown or non-string one dropped (the card shows none)
    expect(parsePublicProfile({ ...p, title: 'nope' })?.title).toBeUndefined();
    expect(parsePublicProfile({ ...p, title: 5 })).not.toHaveProperty('title');
    expect(parsePublicProfile({ ...p, title: 'angler' })?.title).toBe('angler');
    // RB11: a treasure id is kept only when it is a treasure of this build
    expect(parsePublicProfile({ ...p, treasure: 'sevenfold' })?.treasure).toBe('sevenfold');
    expect(parsePublicProfile({ ...p, treasure: 'wood' })).not.toHaveProperty('treasure');
    expect(parsePublicProfile({ ...p, treasure: 7 })).not.toHaveProperty('treasure');
  });
});

describe('RB11 the treasure on the card', () => {
  it('is the picked treasure while the save holds it, never the bag around it', () => {
    const s = richState();
    const held = { ...s, player: { ...s.player, treasure: 'moonwell', materials: { ...s.player.materials, moonwell: 1 } } };
    const p = buildPublicProfile('Ann Pub', held, null, false)!;
    expect(p.treasure).toBe('moonwell');
    expect(JSON.stringify(p)).not.toContain('materials');
    expect(buildPublicProfile('Ann Pub', { ...s, player: { ...s.player, treasure: 'moonwell' } }, null, false)).not.toHaveProperty('treasure');
    expect(buildPublicProfile('Ann Pub', null, START_LOOK, false)).not.toHaveProperty('treasure');
  });
});

describe('the best catch on the card', () => {
  it('counts a length from an old save without a record', () => {
    const s = richState();
    const p = buildPublicProfile('Ann Pub', { ...s, player: { ...s.player, biggest: { stripe_pike: 85 } } }, null, true)!;
    expect(p.achievements).toContainEqual({ kind: 'catch', fish: 'stripe_pike', cm: 85 });
  });
});
