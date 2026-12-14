// C3 TOY BLOCKS (docs/PLAN-WAVE-C.md C3, owner Q28: never dice, never money): the numbers of shared/src/toyBlocks.ts and the spring part
// of shared/src/realm/jump.ts. PROPOSAL numbers, tuned by feel.

/** SONG BLOCK: the eight notes (Hz) of one scale, C major pentatonic over two octaves: C4 D4 E4 G4 A4 C5 D5 E5. Note index 0..7. */
export const SONG_NOTES_HZ: readonly number[] = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

/**
 * SONG BLOCK "tile": the block UNDER a song block shifts its note by this many steps (so a flat path over different tiles plays a tune).
 * Any other block (and terrain dirt, grass, air, the floor) shifts 0. The height (stack level in a room, y in the realm) adds one step per level.
 */
export const SONG_TILE_SHIFT: Readonly<Record<string, number>> = {
  planks: 1,
  stone: 2,
  brick: 3,
  glass: 4,
  copper_plate: 5,
  marble: 6,
  quartz: 7,
};

/** CALL BELL: a ring gives the longest-waiting seated guest this much more patience, once per guest. */
export const BELL_CALM_MS = 8000;
/** CALL BELL: rings closer together than this do nothing for the guests (only the sound). Session state, passed in. */
export const BELL_COOLDOWN_MS = 5000;

/** D7 TOY BLOCKS (shared/src/toyActions.ts; PROPOSAL numbers). A kicked ball rolls at most this many cells along the kick, and stops
 *  before the first cell a block could not stand on (a wall, furniture, a plant, another block, an avatar, the door zone). */
export const BALL_ROLL_CELLS = 3;
/** D7: the walk level a shut door, a ball or a campfire on top of a stack gives its cell for the PLAYER: higher than any step, so a wall. */
export const TOY_WALL_LEVEL = 99;
/** D7: a press on a door, ball or campfire USES it on release; it only starts punching after the press was held this long (ms). */
export const TOY_BREAK_HOLD_MS = 450;

/** SPRING CUSHION (realm): walking onto one throws the avatar this high (blocks above the cushion top). The plain jump is REALM_JUMP_APEX 1.3. */
export const REALM_SPRING_APEX = 2.6;
/** SPRING CUSHION: a Jump pressed on it (or buffered on landing) goes this high: clears a 3-high wall. */
export const REALM_SPRING_JUMP_APEX = 3.6;
/** SPRING CUSHION: landing on it bounces back up to this share of the fall height... */
export const REALM_SPRING_KEEP = 0.6;
/** ...until that would be lower than this (then the avatar simply stands on it). */
export const REALM_SPRING_MIN_APEX = 0.7;
