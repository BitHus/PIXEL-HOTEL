// LocalGameAPI helpers: GOLD AS FURNITURE (owner 2 Dec, shared/src/goldFurni.ts). Mint wallet gold into coin pieces and melt them back,
// through the shared rules (ledger 'exchange'). The switch is the config flag GOLD_FURNI_ENABLED, or the session debug switch below.
import { applyChange, exchangeFurniToGold, exchangeGoldToFurni, GOLD_FURNI_ENABLED, goldExchangeView, type GoldExchangeView } from '@pixel-hotel/shared';
import { cheatsAllowed } from './cheatGate.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

/** Debug only (Settings > Debug): the exchange is on for this session (never saved). */
let debugOn = false;
const enabled = (): boolean => GOLD_FURNI_ENABLED || debugOn;

export const goldApi = {
  async goldExchange(h: LocalGameAPI): Promise<GoldExchangeView> {
    return goldExchangeView(h.state, enabled());
  },

  async mintGold(h: LocalGameAPI, typeId: string, qty: number): Promise<GoldExchangeView | null> {
    const next = exchangeGoldToFurni(h.state, typeId, qty, h.now(), enabled());
    if (!next) return null;
    h.commit(next);
    return goldExchangeView(next, enabled());
  },

  async meltGold(h: LocalGameAPI, typeId: string, qty: number): Promise<GoldExchangeView | null> {
    const next = exchangeFurniToGold(h.state, typeId, qty, h.now(), enabled());
    if (!next) return null;
    h.commit(next);
    return goldExchangeView(next, enabled());
  },

  /** Refused on a public host (cheatGate.ts; GOLD_BUY_ENABLED is off and the wallet is not the server's): nothing changes. */
  async debugGoldFurni(h: LocalGameAPI, gold: number): Promise<GoldExchangeView> {
    if (!cheatsAllowed()) return goldExchangeView(h.state, enabled());
    debugOn = true;
    const next = Number.isInteger(gold) && gold > 0 ? applyChange(h.state, { reason: 'debug', gold, note: 'test gold (gold furni debug)' }, h.now()) : null;
    if (next) h.commit(next);
    return goldExchangeView(h.state, enabled());
  },
};
