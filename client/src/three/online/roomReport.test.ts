import { describe, expect, it } from 'vitest';
import type { CloudApiResult } from '../../api/cloudApi.ts';
import { createRoomReport, ROOM_REPORT_KINDS, roomReportErrorText, type ReportableRoom } from './roomReport.ts';
import { waitWords } from './waitText.ts';

function rig() {
  const w = { room: { code: 'AAAAAA', owner: 'Bee', inside: true } as ReportableRoom | null, sent: [] as unknown[], toasts: [] as string[], answer: (_: CloudApiResult<true>) => {} };
  const report = createRoomReport({
    cloud: { report: (req) => { w.sent.push(req); return new Promise((res) => (w.answer = res)); } },
    room: () => w.room,
    toast: (t) => void w.toasts.push(t),
    changed: () => {},
  });
  return { w, report };
}

describe('report a visited room', () => {
  it('a reason sends once; Reported only after the server said yes, and only for that room', async () => {
    const { w, report } = rig();
    expect(report.button()).toEqual({ text: 'Report this room', off: false });
    report.ask(true);
    expect(report.asking).toBe(true);
    const first = report.send('room');
    await report.send('name');
    expect(w.sent).toEqual([{ code: 'AAAAAA', kind: 'room' }]);
    expect([report.button(), report.asking]).toEqual([{ text: 'Sending...', off: true }, false]);
    w.answer({ ok: true, value: true });
    await first;
    expect(report.button()).toEqual({ text: 'Reported', off: true });
    expect(w.toasts).toEqual(['Report received. Thank you.']);
    w.room = { code: 'BBBBBB', owner: 'Cat', inside: false };
    expect(report.button()).toEqual({ text: "Report Cat's room", off: false });
    expect(report.asking).toBe(false);
  });
  it('no connection: no confirmation, and the reasons stay for another try', async () => {
    const { w, report } = rig();
    report.ask(true);
    const sent = report.send('other');
    w.answer({ ok: false, error: 'network' });
    await sent;
    expect(w.toasts).toEqual(['Not sent: no connection. Try again.']);
    expect([report.button()!.off, report.asking]).toEqual([false, true]);
  });
  it('reasons opened for one room never report another; no room = no button', async () => {
    const { w, report } = rig();
    report.ask(true);
    w.room = { code: 'BBBBBB', owner: 'Cat', inside: true };
    await report.send('room');
    expect(w.sent).toEqual([]);
    w.room = null;
    expect(report.button()).toBeNull();
  });
  it('a refusal says how long to wait', () => {
    expect(roomReportErrorText('rate_limited')).toContain('Wait a minute.');
    expect(roomReportErrorText('rate_limited', 5 * 3_600_000)).toContain('Wait 5 hours.');
    expect([0, 60_000, 61_000, 91 * 60_000].map(waitWords)).toEqual(['a minute', 'a minute', '2 minutes', '2 hours']);
  });
  it('every refusal and reason has words', () => {
    expect(new Set(['network', 'rate_limited', 'unauthorized', 'no_room', 'server_error'].map((e) => roomReportErrorText(e))).size).toBe(5);
    expect(ROOM_REPORT_KINDS.map((k) => k.kind)).toEqual(['room', 'name', 'other']);
  });
});
