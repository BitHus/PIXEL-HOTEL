// G4 REGULARS (3D): the words of the regulars' toast, name tag and Menu fold (pure, tested in regularsText.test.ts). The rules are shared/src/regulars.ts.
import { getFurnitureType, getMaterialType, HEARTS_MAX, isMaterialId, type Regular, type RegularRow } from '@pixel-hotel/shared';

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

/** Slice B: a met regular's row with their evenings, e.g. "... (on the menu). Evenings: Mon, Thu"; an unmet row stays as it was. */
export function regularRowEveningText(row: RegularRow, evenings: string): string {
  return row.met && evenings ? `${regularRowText(row)}. Evenings: ${evenings}` : regularRowText(row);
}

// ---------- RG2 REGULARS REFRESH + F5-1 THE USUAL ----------
const furnName = (id: string): string => {
  try {
    return getFurnitureType(id).name;
  } catch {
    return id;
  }
};

/** The toast when a regular's friendship grows a heart. */
export function heartsUpText(r: Regular, hearts: number): string {
  return hearts >= HEARTS_MAX ? `${r.name} is a true friend now: ${hearts} of ${HEARTS_MAX} hearts.` : `${r.name} likes you more: ${hearts} of ${HEARTS_MAX} hearts.`;
}

/** The toast when a regular told the next step of their story. `book` = false while the Book is not in the Menu yet (staging). */
export function storyStepText(r: Regular, step: number, total: number, book = true): string {
  const said = step >= total ? `${r.name} told you the end of their story.` : `${r.name} told you a bit more (${step} of ${total}).`;
  return book ? `${said} Read it in the Book.` : said;
}

/** The toast when the keepsake went into the bag. */
export function keepsakeText(r: Regular, keepsake: string): string {
  return `${r.name} gave you a keepsake: ${furnName(keepsake)}. It is in your bag. Place it in your tavern: ${r.name} will sit by it.`;
}

/** The guess sheet of "the usual". */
export const USUAL_TITLE = 'The usual';
export const USUAL_HOW = 'Pick it from memory. A wrong pick just shows their ticket.';

/** The orders strip chip's hover title for a usual. */
export function usualChipTitle(name: string): string {
  return `${name} wants the usual. Tap to pick it.`;
}

/** The toast after a pick: their reply, then what it is. */
export function usualGuessText(reply: string, hit: boolean, item: string): string {
  return hit ? `"${reply}" ${itemName(item)} it is.` : `"${reply}" They want ${itemName(item)}.`;
}

/** 18E-7: the margin a regular's name tag keeps from the screen's side edges (CSS px). */
export const TAG_EDGE_PX = 4;
/** 18E-7: the centre x of a name tag (translate -50%) so all of it stays on a layer `layerW` wide; a tag wider than the layer stays centred. */
export function tagLeft(x: number, tagW: number, layerW: number): number {
  const half = tagW / 2 + TAG_EDGE_PX;
  if (layerW <= half * 2) return layerW / 2;
  return Math.min(layerW - half, Math.max(half, x));
}
