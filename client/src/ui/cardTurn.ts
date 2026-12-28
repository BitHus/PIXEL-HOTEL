// ONE CARD AT A TIME (play test 28 Dec: the New card, the chest card and the level news stood on screen together, and a New card opened
// over the bobber). Every card that comes up by itself asks here first: is another one up? It only looks at what is VISIBLE, so two waiting
// cards never wait for each other: the first that asks comes up, the other follows when it is gone.
export const CARDS = {
  new: '.stage3d:not([hidden])',
  chest: '.surprise-card:not([hidden])',
  catch: '.catch-show',
  letter: '.letter-card:not([hidden])',
  deed: '.deed3d:not([hidden])',
  offer: '.wo3d-offer',
} as const;
export type CardId = keyof typeof CARDS | 'level';

/** A message with a button (a level gift, a tool on offer) is a small card too; the level news also without one (#ui.level-news, game/progress3d.ts). */
const OFFER = '.toast.toast-chip:not([hidden])';
const LEVEL = '.toast:not([hidden])';

/** The card on screen that `me` has to wait for, or null. */
export function cardUp(ui: Pick<HTMLElement, 'querySelector' | 'classList'>, me: CardId): CardId | null {
  if (me !== 'level' && (ui.querySelector(OFFER) || (ui.classList.contains('level-news') && ui.querySelector(LEVEL)))) return 'level';
  for (const id of Object.keys(CARDS) as (keyof typeof CARDS)[]) if (id !== me && ui.querySelector(CARDS[id])) return id;
  return null;
}
