import { getFurnitureType, TUNES, type FurnitureItem, type TuneNote } from '@pixel-hotel/shared';

export const instruments: ReadonlyMap<string, string> = new Map([
  ['hand_drum', 'Drum'],
  ['lute_stand', 'Lute'],
  ['whistle_rack', 'Whistle'],
  ['hurdy_gurdy', 'Hurdy-gurdy'],
]);

/** Read the room from left to right in build coordinates, independent of camera yaw.
 * The leftmost copy of each instrument plays once. The applause bell stays a manual finale. */
export function songStandMedley(items: readonly Pick<FurnitureItem, 'typeId' | 'roomId' | 'x' | 'uid'>[], roomId: number) {
  const placed = items.filter(i => i.roomId === roomId && instruments.has(i.typeId));
  placed.sort((a, b) => a.x - b.x || a.uid - b.uid);
  const notes: TuneNote[] = [];
  const names: string[] = [];
  for (const id of new Set(placed.map(i => i.typeId))) {
    const tune = getFurnitureType(id).tune;
    const phrase = tune ? TUNES[tune] : undefined;
    if (!phrase?.length) continue;
    names.push(instruments.get(id)!);
    notes.push(...phrase.slice(0, 4));
  }
  if (names.length < 2) return { notes: [], text: 'Place two different instruments in this room to play a medley.' };
  return { notes, text: `Medley, left to right · ${names.join(' → ')}` };
}
