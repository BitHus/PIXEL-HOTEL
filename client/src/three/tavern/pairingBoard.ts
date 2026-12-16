import { foundPairings, getMaterialType, pairingKey, type MaterialId, type MenuRowView, type SeenMap } from '@pixel-hotel/shared';

type Row = Pick<MenuRowView, 'id' | 'on' | 'stock'>;

/** These are the switches and stock shown on the menu. Some servings may already have orders. */
export function pairingBoard(seen: SeenMap, rows: readonly Row[]) {
  const menu = new Map<string, Row>(rows.map(row => [row.id, row]));
  return foundPairings(seen).map(pair => {
    const hints: string[] = [];
    for (const id of [pair.drink, pair.dish]) {
      const row = menu.get(id);
      const name = getMaterialType(id as MaterialId).name;
      if (!row?.stock) hints.push(id === pair.drink ? `Put ${name} on tap.` : `Stock ${name} in the food stash.`);
      else if (!row.on) hints.push(`Switch on ${name}.`);
    }
    return { ...pair, count: seen[pairingKey(pair)]!.count, hints };
  }).sort((a, b) => a.hints.length - b.hints.length);
}
