// LW13 BOOK OF THE LAND: the words of a Land tab card and its detail sheet (the house card: icon, name, ONE status line; the rest in
// the sheet). Pure text from the land facts (shared bookLand.ts): no DOM, display only. A grey card has a sheet too: it says HOW to
// find the thing, never where.

import { LAND_GROUP_NAMES, dateLabel, landEntryFound, type LandEntry, type LandFacts } from '@pixel-hotel/shared';
import type { BookFact } from './bookCardText.ts';

type Entry = Pick<LandEntry, 'key' | 'id' | 'group' | 'line' | 'hint' | 'counted'>;

/** The ONE status line of a card: "Found" / "Seen" / "Dug up 3", or the grey line. */
export function landCardStatus(e: Entry, f: LandFacts): string {
  const s = landEntryFound(e, f);
  if (!s.found) return e.counted ? 'Not found yet' : 'Not seen yet';
  if (e.group === 'find') return `Dug up ${s.count}`;
  return e.counted ? 'Found' : 'Seen';
}

/** The detail sheet, in reading order. Found: kind, count, date, the line, whether it counts. Grey: kind + the hint. */
export function landCardFacts(e: Entry, f: LandFacts): BookFact[] {
  const s = landEntryFound(e, f);
  const facts: BookFact[] = [{ label: 'Kind', value: LAND_GROUP_NAMES[e.group] }];
  if (!s.found) {
    facts.push({ label: e.counted ? 'Found' : 'Seen', value: 'Not yet' }, { label: 'How', value: e.hint });
    return facts;
  }
  if (e.group === 'find') facts.push({ label: 'Dug up', value: String(s.count) });
  if (s.at > 0) facts.push({ label: e.counted ? 'First found' : 'First seen', value: dateLabel(s.at) });
  if (e.line) facts.push({ label: 'Note', value: e.line });
  if (!e.counted) facts.push({ label: 'Sighting', value: 'Kept on this device. Does not count.' });
  return facts;
}

/** The head line of the tab: the counted share. */
export const landFoundLine = (found: number, total: number): string => `${found} / ${total} found`;
/** The second head line: the sightings of this device. */
export const landSightingsLine = (found: number, total: number): string => `Sightings: ${found} / ${total}`;
