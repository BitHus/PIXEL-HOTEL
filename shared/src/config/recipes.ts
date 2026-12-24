// ---------- LEARNING RECIPES (owner 24 Dec; vault 'Recepten vrijspelen'; recipeKnown.ts + recipes.ts, data recipePages.json + renownSteps.json) ----------

/** KILL SWITCH. Off = everybody can make every recipe of before SAVE 74 (as always), and the 20 new ones are shown and made nowhere. OFF until
 *  the recipe book (R2), the gathering places (R3), the pictures (R4) and the people and trial pot (R6) are in: a lock without ways to learn is
 *  only a loss. */
export const RECIPES_ENABLED: boolean = false;
/** Pages on the table at a 'choose' step of renown. */
export const RECIPE_OFFER = 3;
/** The pages come from the first this-many renown pages not known yet (data order = easy first), so a choice is never far out of reach. */
export const RECIPE_OFFER_WINDOW = 6;
/** Hearts at which a regular brings their family recipe. */
export const RECIPE_REGULAR_HEARTS = 2;
/** Renown that opens the trial pot (the same as rank 2, Warm stop). */
export const TRIAL_POT_RENOWN = 600;
/** Things in the trial pot at once. */
export const TRIAL_POT_MIN = 2;
export const TRIAL_POT_MAX = 3;
/** The pages Morwen (Hook & Kettle) sells, in gems: each once, both together a sink of 1,600. */
export const RECIPE_STALL_GEMS: Readonly<Record<string, number>> = { bramble_hop: 400, lantern_feast: 1200 };
/** At most this many silhouettes under 'To find' (never a counter). */
export const RECIPE_HINTS_SHOWN = 6;
/** One week in this many the guests crave a TASTE ('something salty') instead of one dish; the same bonus, only while recipes are learned. */
export const CRAVING_TASTE_EVERY = 3;
/** The tastes a week can crave. 'hearty' is left out: too many dishes have it to be a wish. */
export const CRAVING_TASTES = ['salty', 'smoky', 'fresh', 'sweet', 'strange'] as const;
