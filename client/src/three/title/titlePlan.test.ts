import { expect, it } from 'vitest';
import { titlePlan } from './titlePlan.ts';

const PHONE = { dpr: 3, width: 360, height: 780, touch: true, memoryGB: 8, cores: 8 };
const LINE = { effectiveType: '4g', saveData: false };

it('a slow phone keeps the photo, every other device gets the moving title', () => {
  expect(titlePlan(PHONE, LINE)).toBe('quick');
  expect(titlePlan({ ...PHONE, memoryGB: null, cores: 6 }, { effectiveType: null, saveData: false })).toBe('quick'); // Safari tells nothing: the clock decides
  for (const line of [{ effectiveType: '3g', saveData: false }, { effectiveType: 'slow-2g', saveData: false }, { effectiveType: '4g', saveData: true }]) expect(titlePlan(PHONE, line)).toBe('photo');
  for (const weak of [{ memoryGB: 2 }, { memoryGB: 3 }, { cores: 2 }, { cores: 4, memoryGB: 4 }]) expect(titlePlan({ ...PHONE, ...weak }, LINE)).toBe('photo');
  expect(titlePlan({ ...PHONE, touch: false, cores: 2 }, { effectiveType: '3g', saveData: false })).toBe('live');
});
