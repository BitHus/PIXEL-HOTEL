// SQ10 THE CASTLE GREAT HALL (docs/PLAN-SQUARE-POLISH.md SQ10): an enterable data room through the castle gate (negative id, never saved).
// It only opens panels that already exist (Quests, the notice board, the errand, the festival card, the Book) and pays NOTHING (SQ-Q4);
// thrones are decor (SQ-Q5). Pure numbers only; the client reads ?hall=0 / ?hall=1 (or ?castle=) once per page.

/** Kill switch: false = the castle gate stays shut (portcullis down) and the hall is never entered. ?hall=1 turns it on for a page. */
export const CASTLE_HALL_ENABLED = true;
/** The hall's public room id (below 0: never saved; the square is -100, the carnival -101). */
export const CASTLE_ROOM_ID = -110;
/** Phone caps of the hall scene (measured at 412 x 915, ?stats): triangles and draw calls. castleTris.test.ts guards the hall's own pieces. */
export const CASTLE_TRIS_MAX = 60_000;
export const CASTLE_DRAW_CALL_MAX = 90;
