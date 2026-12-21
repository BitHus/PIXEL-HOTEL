import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { GEM_DENOMS, PALETTE } from '@pixel-hotel/shared';
import { addMoney, chipAt, chipLookOf, chipText, CHIPS_IN_AIR_MAX, CHIP_MERGE_MS, flyMs, type ChipFlight } from './moneyChips.ts';
import { GEM_LOOKS } from './gemLook.ts';

describe('2.26 coin chips by size (GX7)', () => {
  it('the chip of an amount wears the ground gem of its denomination (EC14 1/5/10/50/100)', () => {
    expect(chipLookOf(1).denom).toBe(1);
    expect(chipLookOf(4).denom).toBe(1);
    expect(chipLookOf(9).denom).toBe(5);
    expect(chipLookOf(30).denom).toBe(10);
    expect(chipLookOf(60).denom).toBe(50);
    expect(chipLookOf(120).denom).toBe(100);
    expect(chipLookOf(5000).denom).toBe(100);
    for (const d of GEM_DENOMS) {
      const l = chipLookOf(d);
      expect(PALETTE).toContain(l.mid);
      expect(l.mid).toBe(PALETTE[(PALETTE as readonly string[]).indexOf(l.mid)]);
      expect(GEM_LOOKS[d].ramp.length).toBe(3);
      expect(l.text).toBe(d === 1 ? '#ead4aa' : l.light); // GEM R3: the 1-coin "+N" is cream, not cyan
    }
  });

  it('bigger is bigger, louder (more clinks, lower) and pulses harder: strictly growing over the five sizes', () => {
    const looks = [...GEM_DENOMS].reverse().map((d) => chipLookOf(d));
    for (let i = 1; i < looks.length; i++) {
      const a = looks[i - 1]!;
      const b = looks[i]!;
      expect(b.gemPx).toBeGreaterThan(a.gemPx);
      expect(b.fontPx).toBeGreaterThanOrEqual(a.fontPx);
      expect(b.clinks).toBeGreaterThanOrEqual(a.clinks);
      expect(b.pitch).toBeGreaterThan(a.pitch);
      expect(b.pulseScale).toBeGreaterThan(a.pulseScale);
      expect(b.pulseMs).toBeGreaterThan(a.pulseMs);
    }
    expect(looks[0]!.clinks).toBe(1);
    expect(looks[4]!.clinks).toBe(4);
  });

  it('labels are whole "+N"', () => {
    expect(chipText(12)).toBe('+12');
    expect(chipText(3.7)).toBe('+3');
    expect(chipText(-2)).toBe('+0');
  });
});

describe('2.26 money feedback flight (EUI9)', () => {
  it('flight time grows with distance and stays inside 420..760 ms', () => {
    expect(flyMs(0)).toBe(420);
    expect(flyMs(5000)).toBe(760);
    expect(flyMs(400)).toBeGreaterThan(flyMs(200));
  });

  it('starts at the source, ends in the pill, arcs above both, fades only at the very end', () => {
    const from = { x: 100, y: 500 };
    const to = { x: 320, y: 24 };
    const a = chipAt(from, to, 0);
    const b = chipAt(from, to, 1);
    expect(a.x).toBeCloseTo(100);
    expect(a.y).toBeCloseTo(500);
    expect(b.x).toBeCloseTo(320);
    expect(b.y).toBeCloseTo(24);
    expect(b.opacity).toBe(0);
    expect(chipAt(from, to, 0.5).opacity).toBe(1);
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (k) => {
        const p = chipAt(from, to, k);
        return p.y >= Math.min(from.y, to.y) - 60 - 1e-9 && p.scale > 0 && p.scale <= 1.15 + 1e-9 && p.opacity >= 0 && p.opacity <= 1;
      }),
    );
  });

  it('money right after a launch, or with the air full, joins the newest chip; no money is lost', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: -3, max: 600 }), fc.integer({ min: 0, max: 400 })), { maxLength: 40 }), (events) => {
        const air: ChipFlight[] = [];
        let now = 0;
        let paid = 0;
        for (const [amount, gap] of events) {
          now += gap;
          addMoney(air, amount, now);
          if (amount >= 1) paid += amount;
        }
        return air.length <= CHIPS_IN_AIR_MAX && air.reduce((s, c) => s + c.amount, 0) === paid;
      }),
    );
    const air: ChipFlight[] = [];
    expect(addMoney(air, 0, 0)).toBeNull();
    expect(addMoney(air, 5, 0)!.isNew).toBe(true);
    expect(addMoney(air, 7, CHIP_MERGE_MS - 1)!.isNew).toBe(false);
    expect(air[0]!.amount).toBe(12);
    expect(addMoney(air, 1, CHIP_MERGE_MS * 2)!.isNew).toBe(true);
  });
});
