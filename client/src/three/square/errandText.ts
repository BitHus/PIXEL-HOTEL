// The errand thank-you toast words (pure): the note, then the gift on its own short sentence.
export function errandThanksText(thanks: string, giftName: string): string {
  const note = thanks.trim();
  const gift = giftName.trim();
  if (!gift) return note;
  return `${note} Gift: ${gift}.`;
}
