// LocalGameAPI helper: SQ10 THE CASTLE GREAT HALL (docs/PLAN-SQUARE-POLISH.md SQ10). Read only: which hall things show and which have
// something for you (shared castle.ts castleView), from the API's own getters. The hall pays nothing and changes nothing (SQ-Q4).
import { castleView, isFestival, unlocked, type CastleView } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { stagingOn } from './stageFlag.ts';

export const castleApi = {
  async getCastle(h: LocalGameAPI, tzOffsetMin: number): Promise<CastleView> {
    const [quests, board, errand, square, midwinter] = await Promise.all([h.getQuestBoard(tzOffsetMin), h.getCommissionBoard(tzOffsetMin), h.getErrand(), h.getSquare(), h.getMidwinter()]);
    return castleView({
      open: unlocked(h.state, stagingOn()),
      questsReady: quests.ready,
      requestReady: board.open && board.cards.some((c) => !c.filled && c.refusal === null),
      errand: errand !== null,
      event: isFestival(square.festival) || (midwinter.enabled && (midwinter.open || midwinter.canClaim)),
    });
  },
};
