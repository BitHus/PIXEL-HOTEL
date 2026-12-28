// REPORT A VISITED ROOM (Menu > Online, visitPanel3d.ts): the reasons, the words and the one request under way. For a room whose owner is
// away or closed the door: the server keeps the visit (server/src/recentVisits.ts). No DOM here.
import type { ReportKind } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import { waitWords } from './waitText.ts';

/** The visited room that can be reported now. */
export interface ReportableRoom {
  code: string;
  owner: string;
  /** Still inside, or left a moment ago. */
  inside: boolean;
}

/** 'title' is not offered: a visitor never sees a room title. */
export const ROOM_REPORT_KINDS: readonly { kind: ReportKind; label: string }[] = [
  { kind: 'room', label: 'Rude or unsafe room' },
  { kind: 'name', label: 'Bad player name' },
  { kind: 'other', label: 'Something else' },
];

export function roomReportErrorText(error: string, waitMs?: number): string {
  if (error === 'network') return 'Not sent: no connection. Try again.';
  if (error === 'rate_limited') return `Not sent: too many reports. Wait ${waitWords(waitMs)}.`;
  if (error === 'unauthorized') return 'Not sent: sign in again first.';
  if (error === 'no_room') return 'Not sent: this room is closed now.';
  return 'Not sent. Try again.';
}

export interface RoomReport {
  /** The button's words and whether it can be tapped; null = no button. */
  button(): { text: string; off: boolean } | null;
  /** The reasons show now. */
  readonly asking: boolean;
  ask(on: boolean): void;
  send(kind: ReportKind): Promise<void>;
}

export function createRoomReport(d: { cloud: Pick<CloudApi, 'report'>; room(): ReportableRoom | null; toast(text: string): void; changed(): void }): RoomReport {
  let askedFor: string | null = null;
  let sending: string | null = null;
  const done = new Set<string>();
  return {
    button() {
      const r = d.room();
      if (!r) return null;
      if (sending === r.code) return { text: 'Sending...', off: true };
      if (done.has(r.code)) return { text: 'Reported', off: true };
      return { text: r.inside ? 'Report this room' : `Report ${r.owner}'s room`, off: false };
    },
    get asking() {
      const code = d.room()?.code;
      return code !== undefined && askedFor === code && sending !== code && !done.has(code);
    },
    ask(on) {
      askedFor = on ? (d.room()?.code ?? null) : null;
      d.changed();
    },
    async send(kind) {
      const code = d.room()?.code;
      // The reasons were for the room they were opened for; one request at a time.
      if (!code || code !== askedFor || sending !== null || done.has(code)) return d.changed();
      sending = code;
      d.changed();
      const r = await d.cloud.report({ code, kind });
      sending = null;
      if (r.ok) done.add(code);
      d.toast(r.ok ? 'Report received. Thank you.' : roomReportErrorText(r.error, r.waitMs));
      d.changed();
    },
  };
}
