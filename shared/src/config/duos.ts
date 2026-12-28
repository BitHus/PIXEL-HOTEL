import type { EnemyKind } from './dungeon.ts';

// ---------- SET PAIRS (26 Dec; vault note 'Diepte bos mijn crypte', slab 2): some of the crypt's packs become pairs that cover each other. ----------
// Rules: dungeon/duos.ts. The same enemies as before, only put together on purpose, after every kind of the floor is known. Only a run
// STARTED with the switch has them (run.duos): an older saved run plays on as it was. No new ids, no SAVE change.

/** Kill switch: false = new crypt runs keep packs of chance. */
export const DUOS_ENABLED = true;

export type DuoId = 'shield' | 'bell' | 'ram' | 'cover' | 'dive' | 'library';

export interface DuoDef {
  id: DuoId;
  /** From this floor on. */
  from: number;
  /** Who stands nearer the door and who stands behind, the most wanted kind first. */
  front: readonly EnemyKind[];
  back: readonly EnemyKind[];
}

/**
 * What each pair asks of the player:
 * - shield: a Lid Warden before a shooter. Roll past the lid, or take the shooter first.
 * - bell: a Bell Keeper behind a sleeping group. Run past them and fell the keeper before the bell, or make ready.
 * - ram: a Tomb Ram with a walker before it. Lure the ram into the wall, then strike.
 * - cover (floor 1): a slow foe before a shooter: walk round it, the shooter is weak up close.
 * - dive (floor 1): a hopper and a bat. Keep moving, but never along the bat's line.
 * - library: a Biting Book before an Ink Spirit. Step across the snap, but not onto the circle; the spirit is weak up close.
 * Which ones a floor gets, and how many, is a hash of its seed and number.
 */
export const FOE_DUOS: readonly DuoDef[] = [
  { id: 'shield', from: 2, front: ['lid_warden'], back: ['ash_bowman', 'laser_sentinel', 'ink_spirit'] },
  { id: 'bell', from: 2, front: ['skeleton', 'twin_ooze', 'slime', 'bat', 'wickling', 'tomb_ram', 'lid_warden', 'ash_bowman', 'laser_sentinel', 'bite_book', 'ink_spirit'], back: ['bell_keeper'] },
  { id: 'ram', from: 2, front: ['skeleton', 'twin_ooze', 'slime', 'bat', 'bite_book'], back: ['tomb_ram'] },
  { id: 'dive', from: 1, front: ['slime', 'twin_ooze'], back: ['bat'] },
  { id: 'cover', from: 1, front: ['twin_ooze', 'slime', 'skeleton', 'bite_book'], back: ['ash_bowman', 'laser_sentinel', 'ink_spirit'] },
  { id: 'library', from: 2, front: ['bite_book'], back: ['ink_spirit'] },
];

/**
 * LOOSER (owner 26 Dec: not always a duo). How many set pairs a floor wants, in percent: none, one, two. Never more than two.
 * A floor may end up with fewer when its foes do not fit a pair.
 */
export const DUO_COUNT_PERCENT: readonly number[] = [15, 50, 35];
/** The other foes stand alone, except now and then one group of three (from this floor on; a floor without a pair always tries one). */
export const TRIO_PERCENT = 60;
export const TRIO_FROM_FLOOR = 2;

/** How far from the door side of the room the two stand (blocks): both in one phone picture, with a step to go round the first. */
export const DUO_FRONT_BLOCKS = 2;
export const DUO_BACK_BLOCKS = 4;
/** The keeper of a bell pair starts to ring when you step into its room and rings this long (a loose one BELL_RING_MS): enough to run across its room and strike. */
export const BELL_DUO_RING_MS = 3000;
