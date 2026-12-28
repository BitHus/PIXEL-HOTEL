// D20 MIDWINTER NOW (ROADMAP D20, IDEAS-14DEC R6): the numbers of shared/src/snowPlay.ts. Snowballs on the castle square that do nothing
// but fun (no damage, no reward, no money) and a snowman from a snow pile (look only, gone when you leave the square). PROPOSAL numbers, tuned by feel.

/** Holding the Snowball button this long (ms) charges a full throw. */
export const SNOW_CHARGE_MS = 900;
/** The shortest (a quick tap) and the longest (full charge) throw, world px along the ground (32 px = one cell). */
export const SNOW_MIN_PX = 64;
export const SNOW_MAX_PX = 224;
/** The top of the arc above the straight line from the hand to the landing, px (a quick throw is flat, a full one lobs). */
export const SNOW_PEAK_MIN_PX = 10;
export const SNOW_PEAK_MAX_PX = 44;
/** The hand the ball leaves from, px above the ground. */
export const SNOW_HAND_PX = 40;
/** Flight time (ms): a quick throw and a full one. */
export const SNOW_FLIGHT_MIN_MS = 320;
export const SNOW_FLIGHT_MAX_MS = 640;
/** A townsperson is hit within this many px of the ball's ground spot while the ball is lower than SNOW_FOLK_HEIGHT_PX. */
export const SNOW_HIT_PX = 18;
export const SNOW_FOLK_HEIGHT_PX = 58;
/** RATE LIMIT: at least SNOW_GAP_MS between throws, at most SNOW_BURST throws in any SNOW_BURST_WINDOW_MS. */
export const SNOW_GAP_MS = 450;
export const SNOW_BURST = 6;
export const SNOW_BURST_WINDOW_MS = 10_000;
/** THE SNOW PILE: the preferred cell, counted from the square's arrival spot (cells), and how far (cells) it may move to find a free one. */
/* 28 DEC: beside the lane in from the arch; it lay behind the Parcel Counter, whose awning hid it and took the taps. */
export const SNOW_PILE_FROM_ARRIVAL = { dc: 1, dr: -2 } as const;
export const SNOW_PILE_SEARCH_CELLS = 6;
/** The snowman's stages: 0 = only the pile, 1 = the big ball, 2 = + the body, 3 = + the head (done). A hat is a 4th, optional tap. */
export const SNOWMAN_STAGES = 3;
