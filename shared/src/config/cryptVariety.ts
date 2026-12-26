// ---------- EVERY CRYPT RUN DIFFERENT (owner 26 Dec: runs felt the same) ----------
// Rules: dungeon/floorShapes.ts (the shape of a floor), dungeon/floorFinds.ts (the special room), dungeon/floorMood.ts (the mood).
// Everything is a hash of the run seed and the floor. Only a run STARTED with the switch has it (run.varied): a saved run plays on as it was.

/** Kill switch: false = new crypt runs keep the old single kind of layout and the five old moods. */
export const CRYPT_VARIETY_ENABLED = true;

export type FloorShape = 'rooms' | 'hall' | 'winding' | 'ring' | 'chambers' | 'bridge';
/** 'rooms' = the layout as it was. A run shows no shape twice while it has fewer floors than there are shapes. */
export const FLOOR_SHAPES: readonly FloorShape[] = ['rooms', 'hall', 'winding', 'ring', 'chambers', 'bridge'];

export type CryptFind = 'hoard' | 'camp' | 'well' | 'locked';
export const CRYPT_FINDS: readonly CryptFind[] = ['hoard', 'camp', 'well', 'locked'];
/** Now and then: this share of the runs (percent) has ONE find room, on one of the floors before the king's. */
export const FIND_PERCENT = 60;
/** The hoard gathers at most this many of the floor's own wooden chests. */
export const HOARD_CHESTS = 3;
/** A varied floor has at least this many foes (the king not counted): the draw alone left 1 floor in 12 with two or fewer, some with none. */
export const VARIED_FOES_MIN = 3;
/** At most this many big mood pieces (crystals, mushrooms, fallen stone, candles) stand along the walls of a floor. */
export const MOOD_PIECES_MAX = 22;
/** More room for the draw than the old layout needs: a set piece fits less often. */
export const SHAPE_ATTEMPTS = 500;
