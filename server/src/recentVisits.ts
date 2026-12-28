// Rooms an account visited lately, kept so they stay REPORTABLE after the owner closed the door, changed the code or sent the visitor out
// (all three take the share row or the access away). Memory only: account ids, a code and a time; a server restart forgets it.

/** A visited room stays reportable this long after it was opened (a visit can last an evening; the client offers it 5 minutes after leaving). */
export const VISIT_REPORT_MS = 24 * 3_600_000;
/** Rooms kept per visitor. */
const KEEP = 5;

export interface VisitedRoom {
  code: string;
  targetId: number;
  roomId: number;
}

export class RecentVisits {
  private readonly rooms = new Map<number, (VisitedRoom & { at: number })[]>();

  note(visitorId: number, room: VisitedRoom, now: number): void {
    const list = (this.rooms.get(visitorId) ?? []).filter((r) => r.code !== room.code);
    this.rooms.set(visitorId, [...list, { ...room, at: now }].slice(-KEEP));
  }

  find(visitorId: number, code: string, now: number): VisitedRoom | null {
    return this.rooms.get(visitorId)?.find((r) => r.code === code && now - r.at < VISIT_REPORT_MS) ?? null;
  }

  sweep(now: number): void {
    for (const [id, list] of this.rooms) if (list.every((r) => now - r.at >= VISIT_REPORT_MS)) this.rooms.delete(id);
  }

  get size(): number {
    return this.rooms.size;
  }
}
