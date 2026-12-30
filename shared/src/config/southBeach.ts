// SOUTH BEACH as a real place (southBeach.ts, vault 'Alles groot en avontuur' P1): the numbers; the layout is shared/data/southBeach.json.

/** The beach's room id (a data room like the castle square and the woodland: negative, never saved). */
export const SOUTH_BEACH_ROOM_ID = -130;
/** How far (cells) the avatar may stand from a thing to use it. */
export const SOUTH_BEACH_REACH = 2.1;
/** How far (px) the avatar may stand from the water it casts into. */
export const SOUTH_BEACH_CAST_PX = 160;
/** Swings or scoops a spot takes (the last one gives the find). */
export const SOUTH_BEACH_HITS = { mound: 3, pool: 1, crate: 4 } as const;
export const SOUTH_BEACH_STRONGBOX_HITS = 6;
/** The tide inside one beach tide (BEACH_TIDE_MS), as shares: high water, the ebb, low water, the flood. */
export const BEACH_TIDE_MS = 20 * 60_000;
export const SEA_EBB = 0.3;
export const SEA_LOW = 0.42;
export const SEA_FLOOD = 0.88;
/** The lighthouse terrace's height (cells). */
export const SOUTH_BEACH_TOWER_H = 4.2;
