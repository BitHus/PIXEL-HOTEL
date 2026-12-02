// ITEM CARD, trade line (3.15b PW14): says why an item cannot be traded, or null when it can. Reads shared lineBlocked.
import { getFurnitureType, isMaterialId, lineBlocked, type MaterialId, type TradeLine, type TradeProblemCode } from '@pixel-hotel/shared';

const WHY: Partial<Record<TradeProblemCode, string>> = {
  untradeable: 'Not tradeable: it is bound to you.',
  rank_blocked: 'Not tradeable yet: legendary items stay with their owner for now.',
  unknown_item: '',
};

/** The reason line for an item id (material or furniture), or null when it may be traded. */
export function tradeNote(id: string): string | null {
  let line: TradeLine;
  if (isMaterialId(id)) line = { kind: 'material', id: id as MaterialId, qty: 1 };
  else {
    try {
      getFurnitureType(id);
    } catch {
      return null;
    }
    line = { kind: 'furniture', uid: 0, typeId: id };
  }
  const code = lineBlocked(line);
  if (code === null) return null;
  const text = WHY[code];
  return text ? text : null;
}
