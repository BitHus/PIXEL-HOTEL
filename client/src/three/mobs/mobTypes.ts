// 3D mobs (docs/PLAN-CONTROLS-MOBS.md Part B): the public shapes. Art only: no rules, no numbers, no behaviour.
// The caller owns every value in MobPose (from the run state); update(pose) is a pure function of it (same pose = same picture).
import type * as THREE from 'three';

/** The 10 crypt mobs of B3 plus the Bone King, the L7 Laser Sentinel (a ruin eye) and The Last Pour (24 Dec: a second look of the boss). */
export const CRYPT_MOBS = [
  'bog_slime', 'twin_ooze', 'rattlebones', 'ash_bowman', 'tomb_ram', 'wickling',
  'lid_warden', 'gloom_bat', 'bell_keeper', 'mimic', 'bone_king', 'laser_sentinel', 'last_pour',
] as const;
/** The 5 mine critters of B4. */
export const MINE_MOBS = ['cave_slime', 'cave_bat', 'pebble_mite', 'rock_worm', 'glint_beetle'] as const;
export const MOB_KINDS = [...CRYPT_MOBS, ...MINE_MOBS] as const;
/** 28 Dec: foes that only exist as a file (the mine's guardian: mine/toadSkin.ts; the crypt's: crypt/cryptSkins.ts; the boss: crypt/watcherSkin.ts, fetched when he is on the trip); createMob needs that skin for them. */
export const SKIN_MOBS = ['bite_book', 'ink_spirit', 'stone_watcher', 'giant_toad'] as const;
export type SkinMob = (typeof SKIN_MOBS)[number];
export type MobKind = (typeof MOB_KINDS)[number] | SkinMob;

export const MOB_NAMES: Record<MobKind, string> = {
  bog_slime: 'Bog Slime', twin_ooze: 'Twin Ooze', rattlebones: 'Rattlebones', ash_bowman: 'Ash Bowman',
  tomb_ram: 'Tomb Ram', wickling: 'Wickling', lid_warden: 'Lid Warden', gloom_bat: 'Gloom Bat',
  bell_keeper: 'Bell Keeper', mimic: 'Mimic', bone_king: 'Bone King', cave_slime: 'Cave Slime',
  cave_bat: 'Cave Bat', pebble_mite: 'Pebble Mite', rock_worm: 'Rock Worm', glint_beetle: 'Glint Beetle', laser_sentinel: 'Laser Sentinel', last_pour: 'The Last Pour',
  bite_book: 'Biting Book', ink_spirit: 'Ink Spirit', stone_watcher: 'Stone Watcher', giant_toad: 'Giant Toad',
};

/** The wood and iron of The Last Pour. */
export const BOSS_FINISHES = ['oak', 'claret', 'patina', 'reserve'] as const;
export type BossFinish = (typeof BOSS_FINISHES)[number];

export interface MobOpts {
  /** The Last Pour only: its colours (missing = oak). */
  finish?: BossFinish;
  /** "Ember-touched": orange glow outline and rising embers. */
  elite?: boolean;
  /** Twin Ooze only: one of the two small ones it splits into. */
  small?: boolean;
  /** Shifts the idle phase so a group does not move in step (use the enemy id). */
  seed?: number;
  /** C1 FIGHT 2 (crypt): 'white' = the hurt flash is white (red stays for danger only). Missing = the red flash. */
  hurtTone?: 'white';
  /** C2 (crypt fight2): it carries its own small light and a pale rim, so it stands out from a dark floor (mobGlow.ts). */
  standout?: boolean;
  /** Pebble Mite only: the stone it wears (look only). Missing = shale. */
  stone?: MiteStone;
}
export type MiteStone = 'shale' | 'clay' | 'frost';

export interface MobPose {
  /** The clock in seconds. */
  t: number;
  /** 0..1 how much it is moving (walk / hop / scuttle). */
  move?: number;
  /** 0..1 the wind-up (the tell): 0 = none, 1 = the moment the hit lands. */
  windup?: number;
  /** 0..1 the blow (0 = none): the swing, the hit at mobKit HIT, back to rest at 1. It starts from the full wind-up. */
  strike?: number;
  /** 0..1 the rule is moving it: how far a slime is through its leap (just above 0 = off the floor), 1 = a ram in its charge, a bat in its dive. */
  rush?: number;
  /** Ink Spirit only: how far off its blot comes down (units, before the body's own scale). */
  reach?: number;
  /** The Bone King's move being wound up (his phases): picks his pose. Others ignore it. */
  act?: 'melee' | 'slam' | 'rain' | 'sweep';
  /** 0..1 hurt strength: 1 = just hit; the caller lets it fall to 0 (about 0.2 s). */
  hurt?: number;
  /** 0..1 the blade is on it right now (the hit-stop): bright all over. */
  flash?: number;
  /** 0..1 dying; at 1 nothing is left. */
  death?: number;
  /**
   * 0..1 the ambush or sleep form: Mimic = a closed chest, Pebble Mite = a rock with an ore glint, Rock Worm = under the
   * ground (only cracks), Cave Bat = hanging asleep from the ceiling. Others ignore it.
   */
  hidden?: number;
  /** Mimic only, 0..1: the lid twitch while hidden (drive it up and down once when the player comes near). */
  twitch?: number;
  /** 0..1 dazed (Tomb Ram after a wall; any mob: wobble and circling stars). */
  dazed?: number;
  /** 0..1 asleep (a pack that has not woken): eyes shut, slumped or in a heap, slow breath. */
  sleep?: number;
  /** 0..1 how far outside the player's light it stands (standout only: farther = more light of its own). */
  far?: number;
}

export interface Mob {
  readonly kind: MobKind;
  readonly elite: boolean;
  /** Origin = on the floor, centre of the body; front = +z (turn with rotation.y = atan2(dx, dz)); 1 unit = one cell. */
  readonly root: THREE.Group;
  /** Top of the standing mob (units): a health bar goes just above this. */
  readonly height: number;
  /** Rough body radius on the ground (units): tap targets and ground rings. */
  readonly radius: number;
  /** How long the death pose runs (s) in the crypt. */
  readonly deathS: number;
  /** How long it takes from the hit back to rest (s). */
  readonly strikeS: number;
  update(pose: MobPose): void;
  /** Frees this mob's own geometry and materials. */
  dispose(): void;
}
