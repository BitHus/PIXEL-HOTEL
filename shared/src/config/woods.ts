// R22-PLACE THE WOODLAND (woods.ts): the outdoor place south-west of the town. The numbers; the layout is shared/data/woods.json.

/** The woodland's room id (a data room like the castle square: negative, never saved). */
export const WOODS_ROOM_ID = -120;
/** Hits a woodland tree takes (the lake's TREE_HITS; a better axe needs fewer, sweep.ts treeHitsNeeded). */
export const WOODS_ROCK_HITS = 5;
/** Between two swings of the pickaxe at a rock (ms). */
export const WOODS_ROCK_COOLDOWN_MS = 450;
/** A felled tree grows back after this long: slower than the lake (5 min), so 22 trees together stay under the lake's wood per hour. */
export const WOODS_TREE_REGROW_MS = 30 * 60_000;
/** A broken rock shows its ore again after this long. */
export const WOODS_ROCK_REGROW_MS = 45 * 60_000;
/** A picked patch (berries, mushrooms, herbs) grows back after this long. */
export const WOODS_FORAGE_REGROW_MS = 3 * 60 * 60_000;
/** How far (px) the avatar may stand from a thing to use it. */
export const WOODS_REACH_PX = 72;
/** How far (px) the avatar may stand from the water it casts into. */
export const WOODS_CAST_REACH_PX = 160;
/** A rock gives this much coal, and by chance one ore. */
export const WOODS_ROCK_COAL = { min: 1, max: 2 } as const;
export const WOODS_ROCK_COPPER_CHANCE = 0.4;
export const WOODS_ROCK_IRON_CHANCE = 0.12;
