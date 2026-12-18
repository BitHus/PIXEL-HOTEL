// RG2 REGULARS: the words of a regular's page in the Book (pure, tested in bookRegularsText.test.ts). The rules are shared/src/regularsStory.ts.
import { getFurnitureType, getMaterialType, HEARTS_MAX, isMaterialId, type FriendView } from '@pixel-hotel/shared';

const itemName = (id: string): string => (isMaterialId(id) ? getMaterialType(id).name : id);
const furnName = (id: string): string => {
  try {
    return getFurnitureType(id).name;
  } catch {
    return id;
  }
};

/** The card's status line: hearts in words (the pixel hearts sit next to it). */
export function friendStatus(f: FriendView): string {
  return f.toNext === null ? 'True friend' : `${f.hearts} of ${HEARTS_MAX} hearts`;
}

/** The sheet's friendship facts of a met regular (label, value). */
export function friendFacts(f: FriendView): { label: string; value: string }[] {
  const out = [{ label: 'Friendship', value: f.toNext === null ? `${f.hearts} of ${HEARTS_MAX} hearts (full)` : `${f.hearts} of ${HEARTS_MAX} hearts` }];
  if (f.usual) out.push({ label: 'The usual', value: itemName(f.usual) });
  if (f.request) out.push({ label: 'Asked for', value: itemName(f.request) });
  if (f.seatName) out.push({ label: 'Likes to sit', value: f.seatName.charAt(0).toUpperCase() + f.seatName.slice(1) });
  if (f.keepsake) out.push({ label: 'Keepsake', value: f.keepsakeGiven ? `${furnName(f.keepsake)}. Place it in your tavern: they sit by it.` : 'At the end of their story' });
  return out;
}

/** The story as Book lines: the told steps in their words, then one line for what is still to come. */
export function storyLines(f: FriendView): string[] {
  const told = f.story.map((s, i) => `${i + 1}. "${s}"`);
  const left = f.storyLength - f.story.length;
  if (left <= 0) return told;
  return [...told, told.length === 0 ? 'Their story: be a good host and they will tell it.' : `${left} more to hear.`];
}
