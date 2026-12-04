// The errand thank-you toast words (pure): the note, then the gift on its own short sentence.
export function errandThanksText(thanks: string, giftName: string, tickets = 0): string {
  const note = thanks.trim();
  const gift = giftName.trim();
  // L14b: with the carnival on, the errand also names its carnival tickets (a bag item).
  const fair = tickets > 0 ? ` +${tickets} carnival ticket${tickets === 1 ? '' : 's'}.` : '';
  if (!gift) return `${note}${fair}`;
  return `${note} Gift: ${gift}.${fair}`;
}
