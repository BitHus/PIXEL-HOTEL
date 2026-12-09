import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DOORS_MAX, openDoorText, parseOpenDoors, pickOpenDoors, type DoorHost } from './doors.ts';
import { parseClientMessage, watcherView } from './live.ts';

const host = (accountId: number, name: string, inside = 0, hidden = false): DoorHost => ({ accountId, name, inside, hidden });

describe('pickOpenDoors', () => {
  it('drops the asker, hidden hosts and doubles; most inside first, then by name', () => {
    const rows = pickOpenDoors([host(1, 'Me'), host(2, 'Bee', 1), host(3, 'Ann', 1), host(4, 'Cat', 3), host(5, 'Blocked', 9, true), host(4, 'Cat', 3)], 1);
    expect(rows).toEqual([{ name: 'Cat', inside: 3 }, { name: 'Ann', inside: 1 }, { name: 'Bee', inside: 1 }]);
  });

  it('caps at DOORS_MAX', () => {
    const hosts = Array.from({ length: 50 }, (_, i) => host(i + 2, `P${i}`, i % 4));
    expect(pickOpenDoors(hosts, 1)).toHaveLength(DOORS_MAX);
  });

  it('a row carries ONLY the public name and the count (fast-check: nothing private leaks)', () => {
    const arb = fc.array(
      fc.record({ accountId: fc.integer({ min: 1, max: 40 }), name: fc.string({ maxLength: 16 }), inside: fc.integer({ min: 0, max: 30 }), hidden: fc.boolean(), username: fc.string(), displayName: fc.string(), innName: fc.string() }),
      { maxLength: 40 },
    );
    fc.assert(
      fc.property(arb, fc.integer({ min: 1, max: 40 }), (hosts, asker) => {
        const rows = pickOpenDoors(hosts, asker);
        for (const r of rows) {
          expect(Object.keys(r).sort()).toEqual(['inside', 'name']);
          const from = hosts.filter((h) => h.name === r.name && !h.hidden && h.accountId !== asker);
          expect(from.length).toBeGreaterThan(0);
        }
        expect(rows.length).toBeLessThanOrEqual(DOORS_MAX);
        expect(JSON.stringify(rows)).not.toMatch(/accountId|username|displayName|innName|hidden/);
      }),
    );
  });
});

describe('parseOpenDoors', () => {
  it('keeps clean rows only and drops extra keys', () => {
    const rows = parseOpenDoors([{ name: 'Ann Bee', inside: 2, username: 'x' }, { name: '<b>', inside: 1 }, { name: 'Cat', inside: -1 }, null, 'x', { name: 'Dot', inside: 0 }]);
    expect(rows).toEqual([{ name: 'Ann Bee', inside: 2 }, { name: 'Dot', inside: 0 }]);
    expect(parseOpenDoors('nope')).toEqual([]);
  });

  it('text', () => {
    expect(openDoorText({ name: 'Ann', inside: 2 })).toBe('Ann (2 inside)');
    expect(openDoorText({ name: 'Ann', inside: 0 })).toBe('Ann');
  });
});

describe('protocol', () => {
  it('doors is a client message without fields; a watcher never gets a doors answer', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'doors', who: 'x' }))).toEqual({ t: 'doors' });
    expect(watcherView({ t: 'doors', on: true, rows: [{ name: 'Ann', inside: 1 }] })).toBeNull();
  });
});
