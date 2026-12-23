// LocalGameAPI helper: CS4 THE STALL BUY (docs/PLAN-CASTLE-SQUARE.md 5.4). The seam the server (P5) takes over: a stall refuses what it does
// not sell now, then the SAME catalog rule runs through the API's own method (same price, same ledger reason, same quests, Book and xp).
import { getStall, stallGoodOpen, stallOpen, stallSellsNow, weekIndexOf, type GoodsKind, type SeedId, type ShopGearId, type StallBuyResult, type StallId, type StyleKind, WORLD_LOCK_ID } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const squareApi = {
  async buyAtStall(h: LocalGameAPI, stall: StallId, kind: GoodsKind, id: string, qty = 1): Promise<StallBuyResult | null> {
    const s = getStall(stall);
    if (!s || !stallOpen(s) || kind === 'packs') return null;
    if (!(id === WORLD_LOCK_ID && kind === 'blocks' && stall === 'chip_chisel' && h.worldsOn()) && !stallSellsNow(stall, kind, id, weekIndexOf(h.now()))) return null;
    // EI-R2: the tailor's clothes (and claw / showcase pieces) sell only once their stage is open (shared staging.ts stallGoodOpen; the same default switch as the stall rows in square.ts goodsRows).
    if (!stallGoodOpen(h.state, kind, id)) return null;
    const n = Math.max(1, Math.floor(qty));
    switch (kind) {
      case 'furniture': {
        const r = await h.buyCatalog(id);
        return r ? { gains: r.gains, first: r.first } : null;
      }
      case 'seeds': {
        const g = await h.buySeeds(id as SeedId, n);
        return g ? { gains: g, first: false } : null;
      }
      case 'blocks': {
        const g = await h.buyBlocks(id, n);
        return g ? { gains: g, first: false } : null;
      }
      case 'gear': {
        const g = await h.buyGear(id as ShopGearId);
        return g ? { gains: g, first: false } : null;
      }
      case 'hats':
        return (await h.buyHat(id)) ? { gains: [], first: false } : null;
      case 'clothes':
        return (await h.buyClothes(id)) ? { gains: [], first: false } : null;
      case 'styles': {
        const [k, sid] = id.split(':') as [StyleKind, string];
        return (await h.buyStyle(k, sid ?? '')) ? { gains: [], first: false } : null;
      }
    }
    return null;
  },
};
