// G4 REGULARS (3D): the words of the regulars' toast, name tag and Menu fold (pure, tested in regularsText.test.ts). The rules are shared/src/regulars.ts.
import { getMaterialType, isMaterialId, type Regular, type RegularRow } from '@pixel-hotel/shared';

const itemName = (id: string): string => (isMaterialId(id) ? getMaterialType(id).name : id);

/** The toast when a regular walks in: a first meeting introduces them, a return names what they came for. */
export function regularArrivalText(r: Regular, visits: number): string {
  const fav = itemName(r.favourite);
  if (visits <= 1) return `A new regular: ${r.name}, ${r.role.toLowerCase()}. Loves ${fav}.`;
  return `${r.name} is back. Keep ${fav} on the menu!`;
}

/** The name tag over a regular's head. */
export function regularTagText(r: Regular): string {
  return r.name;
}

/** The fold's title, e.g. "Regulars (2 / 6 met)". */
export function regularsFoldTitle(rows: readonly RegularRow[]): string {
  return `Regulars (${rows.filter((r) => r.met).length} / ${rows.length} met)`;
}

/** One line of the fold: "Hob Wicket, miller: loves Root ale (on the menu)" or "???: loves Root ale". */
export function regularRowText(row: RegularRow): string {
  const who = row.met ? `${row.name}, ${row.role.toLowerCase()}` : '???';
  return `${who}: loves ${itemName(row.favourite)}${row.favOnMenu ? ' (on the menu)' : ''}`;
}
