// THE DOG (dog.ts): adopted at the castle square, lives with you, digs up a small thing now and then.
/** What Maud asks for it (gems): about half an hour of mixed play (dog.test.ts checks it against the approved wallet hour). */
export const DOG_PRICE = 300;
/** Its finds: at most this many a UTC day, and at least this long between two. */
export const DOG_DIGS_PER_DAY = 4;
export const DOG_DIG_GAP_MS = 4 * 60_000;
/** The names it may already answer to (the adoption card starts with one of them). */
export const DOG_DEFAULT_NAMES: readonly string[] = ['Honey', 'Barley', 'Rusty', 'Maple', 'Toffee', 'Hazel'];
