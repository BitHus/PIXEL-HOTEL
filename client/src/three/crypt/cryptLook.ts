// RT2 TODAY'S CRYPT, the render side: which light the crypt is drawn with and the name on the run HUD chip. The "dark floor" twist is a
// LOOK only (dailyTwists.json `dark`): the same floors, the same enemies, the same reveal radius; the torches just burn low, so the
// world is lit in a tight circle around you and falls off into a deeper blue. A plain run is one step lighter than RT1 since C2. Pure.
import { getCryptTier, getDailyTwist, type DungeonRun } from '@pixel-hotel/shared';

export interface CryptLook {
  dark: boolean;
  /** The scene's fog and background colour. */
  fog: string;
  hemi: number;
  moon: number;
  /** The avatar's torch: power and reach (units). */
  torch: number;
  torchReach: number;
  /** Floor and walls sink into the fog by distance from you: clear inside `near`, `max` of the way to fog past `far` (0 = off). */
  dim: { near: number; far: number; max: number };
  /** The rubble ground and the dim rock past the walls fade between these (units). */
  ground: { near: number; far: number };
  /** Multipliers on the wall torches: light, flame height, floor light pool; and on the glow of the wall caps and the fill light. */
  fireLight: number;
  flame: number;
  pool: number;
  glow: number;
}

export const CRYPT_LOOK: Readonly<CryptLook> = {
  dark: false,
  fog: '#211f2c',
  // C2 (22 Dec): a step lighter than RT1 (1.6 / 0.6 / 2.5): the floor and walls read as stone, not as a hole.
  // MOBS + WORLD 22 DEC: a touch more, now that the light is neutral instead of blue (the dark floor too: 0.85 / 0.22 before).
  hemi: 2.9,
  moon: 1.2,
  torch: 3.6, // 24 Dec: 4.2 of pure orange before; now warm white (crypt3d.ts), which is brighter by itself
  torchReach: 8,
  dim: { near: 3, far: 9, max: 0 },
  ground: { near: 5.5, far: 15 },
  fireLight: 1,
  flame: 1,
  pool: 1,
  glow: 1,
};

export const CRYPT_DARK_LOOK: Readonly<CryptLook> = {
  dark: true,
  fog: '#0e111d',
  hemi: 1.2,
  moon: 0.34,
  torch: 3.4,
  torchReach: 5.5,
  dim: { near: 2.2, far: 6.5, max: 0.86 },
  ground: { near: 2.5, far: 8 },
  fireLight: 0.55,
  flame: 0.55,
  pool: 0.6,
  glow: 0.3,
};

/** The look of a run: dark only on a daily run whose twist says so. */
export function cryptLook(run: Pick<DungeonRun, 'daily'>): Readonly<CryptLook> {
  return run.daily && getDailyTwist(run.daily.twist)?.dark ? CRYPT_DARK_LOOK : CRYPT_LOOK;
}

/** The run HUD chip: "Today: Low torches" on a daily run, "Tier II" on a harder one, null on a random one. */
export function twistChip(run: Pick<DungeonRun, 'daily' | 'tier'>): string | null {
  if (run.tier) return `Tier ${getCryptTier(run.tier)?.mark ?? run.tier}`;
  const t = run.daily ? getDailyTwist(run.daily.twist) : null;
  return t ? `Today: ${t.name}` : null;
}
