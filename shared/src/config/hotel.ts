// THE GRAND HOTEL (H2 = GH1-GH3, docs/PLAN-GRAND-HOTEL.md): the lobby and its landings are PUBLIC rooms built from data (negative ids,
// never saved). All numbers are PROPOSALS (P) from the plan; none of them pays anything.

/** The lobby floor in cells (one rectangle, back wall on top, main door bottom centre). */
export const LOBBY_W = 18;
export const LOBBY_H = 14;
/** A landing (corridor) in cells: 23 x 4, doorways in the back wall, its bottom door is the lift. */
export const LANDING_W = 23;
export const LANDING_H = 4;
/** Doors per landing (7, not 10: rooms have only a back wall for doors). */
export const LANDING_DOORS = 7;
/** Offline landings: 1 Lantern Landing (your door in the middle), 2 Kettle Landing. */
export const LANDING_FLOORS = 2;
/** Neighbours in the lobby at a time (H4) and the fixed staff (H3); the NPC sim is the next slice. */
export const LOBBY_TOWNSFOLK_PRESENT = 4;
export const LOBBY_STAFF = 5;
/** Seats in the lobby (settles, hearth stools, quiz stools, benches, cushion benches + stool, the story chair, two gilded chairs; 7 Dec: more seats for the online meeting place). */
export const LOBBY_SEATS = 30;
/** Public room ids: the lobby, then one per landing (HOTEL_LANDING_ID_BASE - floor). Every public id is below 0. */
export const HOTEL_LOBBY_ID = -1;
export const HOTEL_LANDING_ID_BASE = -10;
/** The residents' example rooms (residentRooms.ts): HOTEL_RESIDENT_ID_BASE - index, up to 60 of them (-100 is the castle square). */
export const HOTEL_RESIDENT_ID_BASE = -40;
