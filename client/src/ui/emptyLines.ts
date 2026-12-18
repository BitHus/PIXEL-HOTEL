// EUI12 EMPTY-STATE HINTS (ROADMAP FH-S; the Travellers Rest hidden-menu lesson): every empty list says in ONE line how to fill it.
// One place for the words so they stay one short sentence each (emptyLines.test.ts). No DOM, no rules.
export const EMPTY_LINES = {
  bag: 'Your bag is empty: break blocks or buy at the square.',
  bagTab: 'Nothing here yet: break, fish, cook or buy to fill it.',
  pieces: 'Nothing placed yet: pick a piece from your bag in Build.',
  giftBox: 'No gifts yet: friends send them from your player card.',
  showcase: 'Nothing to show yet: find pieces on trips and your land.',
  tradeMine: 'Nothing yet: tap a thing in your bag to offer it.',
  tradeTheirs: 'Nothing yet: wait for their offer.',
  pondSwim: 'No fish yet: catch one and put it in.',
  board: 'No requests right now: new ones are pinned up daily.',
  rooms: 'No rooms yet: they show when players open their doors.',
} as const;
