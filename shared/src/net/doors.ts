// OPEN DOORS (PLAN-NEXT-8DEC job 6 first half; server flag PB_DOORS, default OFF): a list of player rooms that are open RIGHT NOW, so people
// can meet without typing an exact name. A row = the host's PUBLIC NAME and how many are inside; never a username, display name,
// tavern name, account id or sid. Who is listed (all on the server, ws/hub.ts + ws/roomSpace.ts): the host is online (a live member
// socket), its suite door is LISTED (the door choice 'Open, on the list'; a plain 'Open' door stays name-only as it always was), the
// asker may visit it today (roomAccess: not blocked) and neither muted the other. Asked with { t: 'doors' }, at most one per
// LIVE_DOORS_GAP_MS per socket (a faster one is dropped quietly). Pure: the pick and the client's check of the answer.

/** One answer lists at most this many rooms (most people inside first). */
export const DOORS_MAX = 20;
/** One `doors` request per this many ms per socket; a faster one is dropped quietly. */
export const LIVE_DOORS_GAP_MS = 5_000;
/** The client asks again this often while it stands in the square or the Grand Hotel entrance (and once when a list opens). */
export const DOORS_POLL_MS = 30_000;
/** After an answer 'off' (PB_DOORS off), the client waits this long before asking again. */
export const DOORS_OFF_WAIT_MS = 5 * 60_000;

/** One open room as the asker sees it: public name + people inside now. Nothing else. */
export interface OpenDoor {
  name: string;
  inside: number;
}

/** What the server knows about one candidate host (never sent). `hidden` = blocked, muted either way, or not visitable for the asker. */
export interface DoorHost {
  accountId: number;
  name: string;
  inside: number;
  hidden: boolean;
}

/** The rows for one asker: no self, nothing hidden, most inside first then by name, at most `max`, only { name, inside }. */
export function pickOpenDoors(hosts: readonly DoorHost[], askerId: number, max: number = DOORS_MAX): OpenDoor[] {
  const seen = new Set<number>();
  const rows: OpenDoor[] = [];
  for (const h of hosts) {
    if (h.accountId === askerId || h.hidden || seen.has(h.accountId) || h.name === '') continue;
    seen.add(h.accountId);
    rows.push({ name: h.name, inside: Math.max(0, Math.floor(h.inside)) });
  }
  rows.sort((a, b) => b.inside - a.inside || a.name.localeCompare(b.name));
  return rows.slice(0, Math.max(0, max));
}

const NAME_OK = /^[\p{L}\p{N} ]{1,24}$/u;

/** The client's check of a server answer: clean rows only (a bad row is dropped), at most DOORS_MAX. */
export function parseOpenDoors(v: unknown): OpenDoor[] {
  if (!Array.isArray(v)) return [];
  const out: OpenDoor[] = [];
  for (const r of v) {
    if (out.length >= DOORS_MAX) break;
    if (typeof r !== 'object' || r === null) continue;
    const { name, inside } = r as Record<string, unknown>;
    if (typeof name !== 'string' || !NAME_OK.test(name)) continue;
    if (typeof inside !== 'number' || !Number.isInteger(inside) || inside < 0 || inside > 1000) continue;
    out.push({ name, inside });
  }
  return out;
}

/** One row as a line: "Ann Bee (2 inside)" / "Ann Bee". */
export function openDoorText(d: OpenDoor): string {
  return d.inside > 0 ? `${d.name} (${d.inside} inside)` : d.name;
}
