import {
  cropPlural, foundPairings, getDrinkType, getFoodType, getMaterialType, isDrinkId, isFoodId, menuFamily, pairingKey,
  type MaterialId, type MenuRowView, type Player, type SeenMap, type TavernView,
} from '@pixel-hotel/shared';

type Row = Pick<MenuRowView, 'id' | 'on' | 'stock'>;
export type PairingKitchen = Pick<Player, 'materials'> & Pick<TavernView, 'brews' | 'cooks' | 'tray' | 'at'>;

/** A single drink batch and a single dish. Ingredients already spent at a station are never counted twice. */
function preparation(id: MaterialId, kitchen: PairingKitchen, hints: string[]): Player['materials'] {
  const name = getMaterialType(id).name;
  const drink = isDrinkId(id);
  if ((kitchen.materials[id] ?? 0) > 0) {
    hints.push(drink ? `Put ${name} on tap.` : `Put ${name} on the food counter.`);
  } else if (kitchen.tray.some(t => t.item === id)) {
    hints.push(`${name} is on the tray.`);
  } else {
    const batches = drink ? kitchen.brews.filter(b => b.drink === id) : kitchen.cooks.filter(c => c.food === id);
    if (batches.some(b => b.readyAt <= kitchen.at)) hints.push(`Collect ${name}.`);
    else if (batches.length) hints.push(`${name} is ${drink ? 'brewing' : 'cooking'}.`);
    else {
      hints.push(`${drink ? 'Brew' : 'Cook'} ${name}.`);
      return drink ? getDrinkType(id).inputs : isFoodId(id) ? getFoodType(id).inputs : {};
    }
  }
  return {};
}

/** These are the switches and stock shown on the menu. Some servings may already have orders. */
export function pairingBoard(seen: SeenMap, rows: readonly Row[], kitchen?: PairingKitchen) {
  const menu = new Map<string, Row>();
  for (const row of rows) {
    if (!row.stock) continue;
    const id = menuFamily(row.id);
    if (!menu.get(id)?.on) menu.set(id, row);
  }
  return foundPairings(seen).map(pair => {
    const hints: string[] = [];
    const need = (id: string): Player['materials'] => {
      const row = menu.get(id);
      const name = getMaterialType(row?.id ?? (id as MaterialId)).name;
      if (!row?.stock) {
        if (kitchen) return preparation(id as MaterialId, kitchen, hints);
        hints.push(id === pair.drink ? `Put ${name} on tap.` : `Put ${name} on the food counter.`);
      } else if (!row.on) hints.push(`Switch on ${name}.`);
      return {};
    };
    const brew = need(pair.drink);
    const dish = need(pair.dish);
    if (kitchen) {
      for (const id of Object.keys({ ...brew, ...dish }) as MaterialId[]) {
        const qty = (brew[id] ?? 0) + (dish[id] ?? 0);
        const have = kitchen.materials[id] ?? 0;
        if (have >= qty) continue;
        const who = brew[id] && dish[id] ? 'Both need' : brew[id] ? 'Brew needs' : 'Dish needs';
        const name = getMaterialType(id).name;
        hints.push(`${who} ${qty} ${qty === 1 ? name.toLowerCase() : cropPlural(name)} · have ${have}.`);
      }
    }
    return { ...pair, count: seen[pairingKey(pair)]!.count, hints };
  }).sort((a, b) => a.hints.length - b.hints.length);
}
