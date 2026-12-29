import { describe, expect, it } from 'vitest';
import { cleanDisplayName, defaultTavernName } from './clothing.ts';
import { START_LOOK } from './config.ts';
import { configForChoice, createNewPlayer } from './newPlayer.ts';
import { renamePlayer, SUGGESTED_NAMES, suggestDisplayName } from './playerName.ts';
import { shapesFor } from './room.ts';

const made = (name: string, innName = '') => createNewPlayer(configForChoice({ name, innName, look: { ...START_LOOK }, hotelShape: shapesFor('hotel')[0]!.id })!, 1000);

describe('a name to start with', () => {
  it('every suggestion is a real name, once, and starts a game', () => {
    expect(new Set(SUGGESTED_NAMES).size).toBe(SUGGESTED_NAMES.length);
    for (const n of SUGGESTED_NAMES) {
      expect(cleanDisplayName(n)).toBe(n);
      expect(n.length).toBeLessThanOrEqual(9);
    }
    expect(made(suggestDisplayName(() => 0)).player.innName).toBe(defaultTavernName(SUGGESTED_NAMES[0]!));
  });
  it('is never the one on screen, at both ends of the rng', () => {
    for (const r of [0, 0.5, 0.999999, 1]) for (const n of SUGGESTED_NAMES) expect(suggestDisplayName(() => r, n)).not.toBe(n);
  });
});

describe('renaming later', () => {
  it('changes the name and the tavern called after it, and nothing else', () => {
    const s = made('Bramble');
    const r = renamePlayer(s, '  Ada   Lee ')!;
    expect([r.player.name, r.player.innName]).toEqual(['Ada Lee', "Ada Lee's Tavern"]);
    expect({ ...r, player: { ...r.player, name: s.player.name, innName: s.player.innName } }).toEqual(s);
  });
  it('a tavern name of its own stays', () => {
    expect(renamePlayer(made('Bram', 'The Gilded Goose'), 'Ada')!.player.innName).toBe('The Gilded Goose');
  });
  it('refuses what is no name, too long, or the same', () => {
    const s = made('Bram');
    for (const bad of ['', '   ', 'a@b', 'x'.repeat(17), 'Bram', ' Bram ']) expect(renamePlayer(s, bad)).toBeNull();
    expect(renamePlayer(s, 'x'.repeat(16))!.player.name).toHaveLength(16);
  });
});
