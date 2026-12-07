// MENU TALKS BACK (FG1): when a menu counts as varied, thin, dear or cheap (shared/src/menuTalk.ts). Words only, no balance numbers.
// How often a guest says it: TALK_CHANCE.menu (config/economy.ts).

/** This many different things (menu families, houseBonus.ts) or more = a varied menu. */
export const MENU_TALK_VARIED = 4;
/** This many different things or fewer = a thin menu. */
export const MENU_TALK_THIN = 1;
/** A price at or above this times the baseValue = far above normal. */
export const MENU_TALK_DEAR_AT = 1.3;
/** A price at or below this times the baseValue = far below normal. */
export const MENU_TALK_CHEAP_AT = 0.7;
