import { describe, expect, it } from 'vitest';
import { eventDaysLeft, eventPiecesInReach, eventTopLine, eventTopLineFor, setEventTopLine } from './eventTop.ts';

const DAY = 86_400_000;
const END = Date.UTC(2027, 0, 6);
const rows = [
  { price: 20, left: 1 },
  { price: 60, left: 1 },
  { price: 30, left: 0 },
];

describe('BIG-ALL-6 event top line', () => {
  it('counts whole days left, the last day as 1, ended as 0', () => {
    expect(eventDaysLeft(END, END - 12 * DAY)).toBe(12);
    expect(eventDaysLeft(END, END - 11.5 * DAY)).toBe(12);
    expect(eventDaysLeft(END, END - 1000)).toBe(1);
    expect(eventDaysLeft(END, END)).toBe(0);
  });
  it('counts only stocked pieces the bag can pay', () => {
    expect(eventPiecesInReach(0, rows)).toBe(0);
    expect(eventPiecesInReach(30, rows)).toBe(1);
    expect(eventPiecesInReach(60, rows)).toBe(2);
  });
  it('reads days, tickets and what is in reach; nothing while closed', () => {
    const now = END - 12 * DAY;
    expect(eventTopLine({ open: true, endMs: END, tickets: 34, rows }, now)).toBe('12 days left. 34 tickets: 1 piece in reach.');
    expect(eventTopLine({ open: true, endMs: END, tickets: 1, rows }, END - 10)).toBe('Last day. 1 ticket: serve guests to earn more.');
    expect(eventTopLine({ open: true, endMs: END, tickets: 5, rows: [{ price: 20, left: 0 }] }, now)).toBe('12 days left. 5 tickets: you have every stall piece.');
    expect(eventTopLine({ open: false, endMs: END, tickets: 34, rows }, now)).toBe('');
    expect(eventTopLine({ open: true, endMs: END, tickets: 34, rows }, END)).toBe('');
  });
  it('the left-over week: the stall\'s days, never "earn more"', () => {
    const left = { open: true, earning: false, endMs: END, rows };
    expect(eventTopLine({ ...left, tickets: 34 }, END - 7 * DAY)).toBe('Stall open 7 more days. 34 tickets: 1 piece in reach.');
    expect(eventTopLine({ ...left, tickets: 3 }, END - 10)).toBe('Last day of the stall. 3 tickets: not enough for a piece.');
  });
  it('never words a countdown clock or a loss', () => {
    const line = eventTopLine({ open: true, endMs: END, tickets: 0, rows }, END - 3 * DAY);
    expect(line).not.toMatch(/\d+:\d+|hurry|expire|lose|lost/i);
  });
  it('keeps the latest line per event and clears it on empty', () => {
    setEventTopLine('midwinter', '3 days left.');
    expect(eventTopLineFor('midwinter')).toBe('3 days left.');
    setEventTopLine('midwinter', '');
    expect(eventTopLineFor('midwinter')).toBeUndefined();
  });
});
