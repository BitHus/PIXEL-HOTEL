/** FV8 kill switch (crop quality, not built). */
export const QUALITY_ENABLED = false;
/** FV8 placeholder chances per harvest of a silver / gold crop (companion + scarecrow raise them later). OWNER OPEN. */
export const QUALITY_CHANCE = { silver: 0.1, gold: 0.02 } as const;
/**
 * FV8 placeholder: house-bonus GEMS a silver / gold dish adds per sale. 0 = quality pays no gems (the gate holds). The plan proposes
 * +1 / +2: the balanceFarm qualityValue row prints how many menu prices that would lift above today's best house bonus. OWNER OPEN.
 */
export const QUALITY_HOUSE_BONUS = { silver: 0, gold: 0 } as const;
/** FV8 placeholder: renown a silver / gold dish adds (the plan's +2 / +5). Renown is not money. OWNER OPEN. */
export const QUALITY_RENOWN = { silver: 2, gold: 5 } as const;

/** FV9 kill switch (giant crops, built 17 Dec on the land: shared/src/realm/giantCrops.ts). false = no 3 x 3 ever merges. */
export const GIANT_ENABLED = true;
/** FV9 (manager pick, owner lets the manager choose small numbers): the chance a ripe 3 x 3 merges, decided ONCE by a pure hash of its nine plants. */
export const GIANT_MERGE_CHANCE = 0.1;
/** FV9: the nine plants count as one field only when planted within this span (ms) of each other: keeping six ripe and replanting three never rolls again. */
export const GIANT_PLANT_SPAN_MS = 10 * 60_000;
/** FV9: punches a giant takes before it bursts (hold to repeat at the plant cooldown). */
export const GIANT_HITS = 5;
/** FV9: extra crops on top of the giant roll (the plan's '+1 rainbow crop' until crop quality exists). */
export const GIANT_BONUS_ITEMS = 1;
/** FV9 (FV-Q4): the crops that can merge into a giant (a ripe 3 x 3). OWNER OPEN list; 28 Dec: five more (each its own shape in
 *  client three/realm/giantModels3d.ts), all rare or ultra rare, so giantYield keeps the same two ratios. */
export const GIANT_CROPS = ['pumpkin_seed', 'sunmelon_seed', 'brown_cap_seed', 'glowcap_spore', 'berry_seed', 'butter_squash_seed', 'emberroot_seed'] as const;
/** FV9: crops a giant rolls; it gives max(this roll, the nine plain harvests' crops) + GIANT_BONUS_ITEMS, so it is never worse; gems = the nine plain rolls, nothing on top. */
export const GIANT_ITEMS = { min: 9, max: 15 } as const;
/** FV20 test limit (plan number), OWNER OPEN: a giant gives at most this x the items of the 9 plain harvests it replaces. */
export const GIANT_YIELD_GAIN_MAX = 1.25;

/** FV13 kill switch (THE CROP BOX, built 18 Dec: shared/src/farmOrders.ts; the Seed Barrow stall shows it). Pays seeds, renown and a
 *  farm decor piece, NEVER gems (FARM_ORDER.gems 0, gate balanceFarm.test.ts). false = the stall shows no box. */
export const FARM_ORDER_ENABLED = true;
/** FV13 placeholders, OWNER OPEN: boxes a week, crops per box, each crop's quantity, seeds paid per box, gems paid per box (0 = none). */
export const FARM_ORDER = { perWeek: 1, crops: 3, qty: 5, seedsPaid: 3, gems: 0, renown: 24 } as const;
/** FV13 (manager pick, small): the farm decor pieces the first crop boxes give, one per box in this order (the 7th box on gives none:
 *  seeds and renown only, so a long player never piles up gifts). Existing garden pieces, also made at carpentry. */
export const FARM_ORDER_GIFTS = ['bird_bath', 'tool_rack', 'bee_skep', 'sundial', 'garden_well', 'pumpkin_scarecrow'] as const;
