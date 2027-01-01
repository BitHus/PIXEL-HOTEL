import { describe, expect, it } from 'vitest';
import { festivalOfVisit, squareFestivalAt } from '@pixel-hotel/shared';
import { festivalArrival } from './squareSeason.ts';

describe('Midwinter on arrival at the square', () => {
  const lights = squareFestivalAt(Date.UTC(2027, 0, 1))!;

  it('gives one short direction only when the stall is open', () => {
    expect(festivalArrival(lights)).toBe('Midwinter stall by the market.');
    expect(festivalArrival(festivalOfVisit(lights, null)!)).toBe('Midwinter Lights');
  });

  it('keeps the ticket reminder after the festival', () => {
    const winter = squareFestivalAt(Date.UTC(2027, 0, 8));
    const leftover = festivalOfVisit(winter, { open: true, leftover: true })!;
    expect(festivalArrival(leftover)).toBe(lights.stall!.leftLine);
  });
});
