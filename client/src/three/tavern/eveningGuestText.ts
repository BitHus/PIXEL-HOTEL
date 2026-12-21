// GUEST OF THE EVENING: the words of the card in the bar's Regulars fold (pure, tested in eveningGuestText.test.ts). Rules: shared/src/eveningGuest.ts.
import { getFurnitureType, getMaterialType, eveningErrands, type EveningGift, type EveningGuestView, type EveningRefusal, type EveningWishKind, type EveningWishView } from '@pixel-hotel/shared';

const first = (name: string): string => name.split(' ')[0] ?? name;

export const EVENING_TITLE = 'Guest of the evening';

/** "2 Copper ore" / "Grilled perch". */
export function eveningWant(v: Pick<EveningGuestView, 'item' | 'qty'>): string {
  const name = getMaterialType(v.item).name;
  return v.qty > 1 ? `${v.qty} ${name}` : name;
}

/** The line under the wish: what, where it comes from and what the bag holds. */
export function eveningNeedLine(v: EveningWishView): string {
  return `${eveningWant(v)} · ${v.where} · In bag ${Math.min(v.have, 99)} / ${v.qty}`;
}

/** The button: "Give to Nell" (null when done). */
export function eveningButton(v: EveningWishView): string | null {
  return v.done ? null : `Give to ${first(v.name)}`;
}

/** The quiet line once today's wish is handed over. */
export function eveningDoneLine(v: Pick<EveningGuestView, 'name'>): string {
  return `${first(v.name)} had the wish today. A new guest tomorrow.`;
}

export function eveningRefusalText(why: EveningRefusal, v: EveningWishView | null): string {
  if (why === 'short' && v) return `You need ${eveningWant(v)}. ${v.where}.`;
  if (why === 'done') return "Today's wish is already handed over.";
  return 'No guest of the evening yet.';
}

/** What they say after the hand-over: thanks, then the bit of their story (and the keepsake by name). */
export function eveningGiftLines(g: EveningGift): string[] {
  const lines = [g.thanks, g.story].filter(Boolean);
  // The card says it all: the keepsake toast is held back for a hand-over here (regulars3d.ts), so its placing hint lives in this line.
  if (g.keepsake) lines.push(`Keepsake: ${getFurnitureType(g.keepsake).name}. It is in your bag. Place it in your tavern and they will sit by it.`);
  return lines;
}

/** The Worlds place a kind's thing comes from. */
const KIND_PLACE: Readonly<Record<EveningWishKind, 'lakeside' | 'mine' | 'realm'>> = { fish_dish: 'lakeside', mine: 'mine', crop: 'realm' };

/** The Worlds screen: at most ONE line per place, only while a wish that comes from there is open and not in the bag yet. */
export function eveningPlaceLines(v: EveningGuestView | null): Partial<Record<'lakeside' | 'mine' | 'realm', string>> {
  const out: Partial<Record<'lakeside' | 'mine' | 'realm', string>> = {};
  for (const w of eveningErrands(v)) {
    out[KIND_PLACE[w.kind]] = `${first(w.name)} would love ${eveningWant(w).toLowerCase()}.`;
  }
  return out;
}
