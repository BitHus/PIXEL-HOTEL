// THE BOOK'S OTHER FOES (28 Dec): foes that share another kind's drop table (dungeon/step.ts enemyTypeOf) have no card in the Enemies tab.
// The Book still counts them under their own name (bookTypeOf), in one calm line. No card = no percent, paid reward or trophy of a save moves.
// Pure, read only.
import type { EnemyKind } from './config.ts';
import type { EnemyTableId } from './dungeon/loot.ts';
import { enemyKey } from './seen.ts';
import type { SeenMap } from './types.ts';

/** Every foe without a card (the Record makes a new kind ask for its name), in the order shown. */
const OTHER_FOES: Record<Exclude<EnemyKind, EnemyTableId>, string> = {
  twin_ooze: 'Twin Ooze', ooze_bit: 'Small Ooze', ash_bowman: 'Gutterling', laser_sentinel: 'Laser Sentinel', wickling: 'Wickling', tomb_ram: 'Tomb Ram',
  lid_warden: 'Lid Warden', bell_keeper: 'Bell Keeper', bite_book: 'Biting Book', ink_spirit: 'Ink Spirit',
  pebble_mite: 'Pebble Mite', rock_worm: 'Rock Worm', glint_beetle: 'Glint Beetle',
};

export interface FoeRecord {
  name: string;
  beaten: number;
}

/** The foes without a card met so far. */
export function otherFoes(seen: SeenMap): FoeRecord[] {
  return Object.entries(OTHER_FOES).flatMap(([kind, name]) => {
    const s = seen[enemyKey(kind)];
    return s ? [{ name, beaten: Math.max(0, s.count) }] : [];
  });
}

/** 'Other foes killed: Gutterling 3, Ink Spirit 0.' (0 = met only, as on the cards); null before the first. */
export function otherFoesLine(seen: SeenMap): string | null {
  const foes = otherFoes(seen);
  return foes.length > 0 ? `Other foes killed: ${foes.map((f) => `${f.name} ${f.beaten}`).join(', ')}.` : null;
}
