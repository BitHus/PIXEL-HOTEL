// READY BADGE (SH10, NOTES SH2 SH3 SH10): the red '!' dot on the Menu button and on the matching tile says "something waits for you".
// The pure part: from the views the GameAPI already gives, which tiles are ready. No DOM, no rules, no new HUD button.
import type { CommissionBoard } from '@pixel-hotel/shared';

export interface ReadyInput {
  /** getQuestBoard().ready: quest and achievement rewards that can be claimed. */
  questsReady: number;
  /** getCommissionBoard(): the board (null = not loaded). */
  board: Pick<CommissionBoard, 'open' | 'cards'> | null;
  /** getRenown().pending: ranks reached whose gift is not collected yet. */
  renownPending: number;
  /** getClaw(): free tries left today, and whether the claw cabinet is owned and the claw is on. */
  clawFree: number;
  clawOwned: boolean;
}

export interface ReadyFlags {
  quests: boolean;
  /** The Board tile: a request that can be handed in now, or a renown gift to collect, or a free claw try (the tavern's tile). */
  board: boolean;
  /** Which of the three lit the Board tile (for its tooltip). */
  boardWhy: ('commission' | 'renown' | 'claw')[];
  any: boolean;
}

export function readyFlags(i: ReadyInput): ReadyFlags {
  const boardWhy: ReadyFlags['boardWhy'] = [];
  if (i.board?.open && i.board.cards.some((c) => !c.filled && c.refusal === null)) boardWhy.push('commission');
  if (i.renownPending > 0) boardWhy.push('renown');
  if (i.clawOwned && i.clawFree > 0) boardWhy.push('claw');
  const quests = i.questsReady > 0;
  return { quests, board: boardWhy.length > 0, boardWhy, any: quests || boardWhy.length > 0 };
}

const WHY_TEXT = { commission: 'a request you can hand in', renown: 'a renown gift to collect', claw: 'a free claw try' } as const;

/** The tooltip addition for the Board tile ('' when nothing waits). */
export function readyTitle(why: ReadyFlags['boardWhy']): string {
  return why.length === 0 ? '' : `Ready: ${why.map((w) => WHY_TEXT[w]).join(', ')}`;
}
