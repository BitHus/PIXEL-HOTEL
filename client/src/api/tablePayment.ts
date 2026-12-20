import { gain, GEMS_GAIN_ID, type Mess, type Point, type TavernClientEvent } from '@pixel-hotel/shared';

// Only the local client has the original table spot at collection. Older events simply lack this cue.
type Receipt = Extract<TavernClientEvent, { t: 'collected' }> & { perfect?: true };

export function tablePayment(mess: Mess, payout: { coins: number; gems: number }, spot: Point): Receipt {
  return {
    t: 'collected', messId: mess.id, coins: payout.coins, spot,
    gains: [gain(GEMS_GAIN_ID, payout.coins + payout.gems, 'common')],
    ...(mess.perfect === true ? { perfect: true } : {}),
  };
}

export function perfectPour(receipt: Receipt): boolean {
  return receipt.perfect === true;
}
