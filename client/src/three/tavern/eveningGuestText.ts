// GUEST OF THE EVENING: the words of the card in the bar's Regulars fold (pure, tested in eveningGuestText.test.ts). Rules: shared/src/eveningGuest.ts.
import { getFurnitureType, getMaterialType, type EveningGift, type EveningGuestView, type EveningRefusal } from '@pixel-hotel/shared';

const first = (name: string): string => name.split(' ')[0] ?? name;

export const EVENING_TITLE = 'Guest of the evening';

/** "2 Copper ore" / "Grilled perch". */
export function eveningWant(v: Pick<EveningGuestView, 'item' | 'qty'>): string {
  const name = getMaterialType(v.item).name;
  return v.qty > 1 ? `${v.qty} ${name}` : name;
}

/** The line under the wish: what, where it comes from and what the bag holds. */
export function eveningNeedLine(v: EveningGuestView): string {
  return `${eveningWant(v)} · ${v.where} · In bag ${Math.min(v.have, 99)} / ${v.qty}`;
}

/** The button: "Give to Nell" (null when done). */
export function eveningButton(v: EveningGuestView): string | null {
  return v.done ? null : `Give to ${first(v.name)}`;
}

/** The quiet line once today's wish is handed over. */
export function eveningDoneLine(v: Pick<EveningGuestView, 'name'>): string {
  return `${first(v.name)} had the wish today. A new guest tomorrow.`;
}

export function eveningRefusalText(why: EveningRefusal, v: EveningGuestView | null): string {
  if (why === 'short' && v) return `You need ${eveningWant(v)}. ${v.where}.`;
  if (why === 'done') return "Today's wish is already handed over.";
  return 'No guest of the evening yet.';
}

/** What they say after the hand-over: thanks, then the bit of their story (and the keepsake by name). */
export function eveningGiftLines(g: EveningGift): string[] {
  const lines = [g.thanks, g.story].filter(Boolean);
  if (g.keepsake) lines.push(`Keepsake: ${getFurnitureType(g.keepsake).name}. It is in your bag.`);
  return lines;
}
