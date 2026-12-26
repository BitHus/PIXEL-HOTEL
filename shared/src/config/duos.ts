import type { EnemyKind } from './dungeon.ts';

// ---------- SET PAIRS (26 Dec; vault note 'Diepte bos mijn crypte', slab 2): the crypt's packs become pairs that cover each other. ----------
// Rules: dungeon/duos.ts. The same enemies as before, only put together on purpose, after every kind of the floor is known. Only a run
// STARTED with the switch has them (run.duos): an older saved run plays on as it was. No new ids, no SAVE change.

/** Kill switch: false = new crypt runs keep packs of chance. */
export const DUOS_ENABLED = true;

export type DuoId = 'shield' | 'bell' | 'ram' | 'cover' | 'dive';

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
 * A floor tries them in this order (bell and ram take turns to go first).
 */
export const FOE_DUOS: readonly DuoDef[] = [
  { id: 'shield', from: 2, front: ['lid_warden'], back: ['ash_bowman', 'laser_sentinel'] },
  { id: 'bell', from: 2, front: ['skeleton', 'twin_ooze', 'slime', 'bat', 'wickling', 'tomb_ram', 'lid_warden', 'ash_bowman', 'laser_sentinel'], back: ['bell_keeper'] },
  { id: 'ram', from: 2, front: ['skeleton', 'twin_ooze', 'slime', 'bat'], back: ['tomb_ram'] },
  { id: 'dive', from: 1, front: ['slime', 'twin_ooze'], back: ['bat'] },
  { id: 'cover', from: 1, front: ['twin_ooze', 'slime', 'skeleton'], back: ['ash_bowman', 'laser_sentinel'] },
];

/** How far from the door side of the room the two stand (blocks): both in one phone picture, with a step to go round the first. */
export const DUO_FRONT_BLOCKS = 2;
export const DUO_BACK_BLOCKS = 4;
/** The keeper of a bell pair starts to ring when you step into its room and rings this long (a loose one BELL_RING_MS): enough to run across its room and strike. */
export const BELL_DUO_RING_MS = 3000;
