// LEVEL GIFTS: the words of the level card (pure, tested). No rules: the rows come from the GameAPI (shared levelGifts.ts).
import { getClothing, getFurnitureType, getMaterialType, isMaterialId, type LevelGift, type LevelGiftRow } from '@pixel-hotel/shared';

export interface GiftThing {
  id: string;
  n: number;
  name: string;
}

/** The things of some gifts as one list: the same thing is added up. A choice counts its three pieces. */
export function giftThings(gifts: readonly LevelGift[]): GiftThing[] {
  const out = new Map<string, GiftThing>();
  const add = (id: string, n: number): void => {
    const t = out.get(id);
    if (t) t.n += n;
    else out.set(id, { id, n, name: giftName(id) });
  };
  for (const g of gifts) {
    for (const [id, n] of Object.entries(g.materials ?? {})) add(id, n ?? 0);
    for (const id of [...(g.furniture ?? []), ...(g.clothing ?? []), ...(g.pick ?? [])]) add(id, 1);
  }
  return [...out.values()];
}

export const giftName = (id: string): string => (isMaterialId(id) ? getMaterialType(id).name : getClothing(id)?.name ?? getFurnitureType(id).name);

export const thingText = (t: GiftThing): string => (t.n > 1 ? `${t.n} × ${t.name}` : t.name);

/** What a level gives, e.g. "3 × Carrot seed" or "Choose 1: Rug, Lamp or Potted flowers". */
export function giftText(g: LevelGift & Pick<LevelGiftRow, 'chosen'>): string {
  if (g.chosen) return giftName(g.chosen);
  if (g.later ?? g.opens) return (g.later ?? g.opens)!;
  const names = giftThings([g]).map(thingText);
  if (!g.pick) return names.join(', ');
  return `Choose 1: ${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/** What comes with the gift: the title, what the level opens, the free skill reset ('' = nothing more). */
export function giftExtras(r: LevelGiftRow): string {
  return [r.title ? `Title: ${r.title}` : '', r.note ?? '', r.freeReset ? '1 free skill reset' : ''].filter(Boolean).join('. ');
}

/** The level-up toast with the gift: "Level 33! 1 skill point. A gift is waiting." */
export function withGiftLine(line: string, waits: boolean): string {
  return waits ? `${/[.!]$/.test(line) ? line : `${line}.`} A gift is waiting.` : line;
}
