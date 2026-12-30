// THE CALM MINE (29 Dec, owner: no fighting in the mine, collectable insects, calm maps). Rules: dungeon/mineBugs.ts; the insects: data/mineBugs.json.
// Every foe a floor used to get pays through an insect (xp, find, gem roll), so calm costs no income.

/** Kill switch: false = new visits have the old foes and warden again (a calm visit in a save stays calm). */
export const MINE_CALM_ENABLED = true;
/** RARER (owner 30 Dec: '3 or 4 in 30 seconds, all different'): one in this many old foes is an insect, and a catch pays for that many foes,
 *  so the income of a careful player stays what it was. It was 1 (every foe). */
export const BUG_ONE_IN = 3;
/** The glow beetle, which walks to rich ore: one in this many of those a floor had. */
export const BUG_LEAD_ONE_IN = 6;
/** A floor has at least this many insects (was 3); one above the old foes pays only its own small xp. */
export const BUGS_PER_FLOOR_MIN = 1;
/** Catching every insect of a floor shows the ladder only on a floor with at least this many: one catch is no short cut. */
export const BUGS_FOR_LADDER = 3;
/** This share of a floor's insects sits inside a rock and crawls out when it breaks (the extra ones always do). */
export const BUG_IN_ROCK_SHARE = 0.4;
/** px: the net's reach (more than one cell: no fiddling). */
export const BUG_CATCH_PX = 42;
/** A rock with an insect in it rustles when you stand this near (px). */
export const BUG_RUSTLE_PX = 112;
/** 'still' and the worm under the floor creep at this pace; the glow beetle walks (px per second; you walk 80). */
export const BUG_CREEP_SPEED = 5;
export const BUG_CRAWL_SPEED = 14;
export const BUG_LEAD_SPEED = 60;
/** 'still': creeps this long, then sits this long. */
export const BUG_CREEP_MS = 1800;
export const BUG_REST_MS = 2600;
/** 'shy': it bolts when you come within BUG_SHY_PX faster than BUG_CALM_SPEED; one dash, then it sits again. */
export const BUG_SHY_PX = 74;
export const BUG_CALM_SPEED = 44;
export const BUG_DASH_SPEED = 98;
export const BUG_DASH_MS = 650;
export const BUG_SHY_REST_MS = 1200;
/** Your pace on the last px to an insect you tapped: calm, so a shy one stays. */
export const CATCH_CALM_PX = 96;
export const CATCH_WALK_SPEED = 40;
/** 'fly': one flight and one landing (a landing is the moment to swing), its circle (px), and one round (ms). */
export const BUG_FLY_MS = 3000;
export const BUG_LAND_MS = 2600;
export const BUG_CIRCLE_PX = 24;
export const BUG_ROUND_MS = 2600;
/** The moon moth drifts to your lamp while you stand still: from this far (px), at this pace, and lands this near. */
export const MOTH_SEES_PX = 190;
export const MOTH_SPEED = 26;
export const MOTH_NEAR_PX = 40;
/** 'burrow': up (catch it now) and under. */
export const BUG_UP_MS = 2600;
export const BUG_UNDER_MS = 1900;
/** 'lead': the glow beetle waits when you fall this far behind (px). */
export const BUG_LEAD_PX = 128;

/** THE GREAT STONE: instead of the warden (depth 5 and 10) one great rock lies on the ladder. It takes this many hits (a basic pickaxe does 1);
 *  at each third insects crawl out in place of the two slimes, and once broken it pays all the warden paid. */
export const GREAT_STONE_HITS = 18;
export const GREAT_STONE_AT: readonly [number, number] = [1 / 3, 2 / 3];
export const GREAT_STONE_BUGS = 1;
/** ...and each pays for this many slimes (30 Dec: it was 2 insects of one slime each). */
export const GREAT_STONE_PAYS = 2;

/** CALM MAPS: ore and rock lie against the cave wall; every so many nodes one may lie in the open. */
export const CALM_OPEN_NODE_EVERY = 5;
/** No node, insect or loose roof within this many steps of where you come down (the first ore of depth 1 keeps its own place). */
export const CALM_SPAWN_CLEAR = 3;
