import { describe, expect, it } from 'vitest';
import { hushLine, LINE_HUSH_MAX_MS } from './lineTurn.ts';

describe('hushLine (CALM SCREEN 20 DEC: one text at a time)', () => {
  const line = { text: 'The foam sits just right.', at: 1000, said: 1000, until: 4000 };
  it('not hushed: the line is untouched', () => {
    expect(hushLine(line, 2000, false, 3000)).toBe(line);
  });
  it('hushed: it waits and keeps its whole reading time for after', () => {
    const l = hushLine(line, 2000, true, 3000)!;
    expect(l.at).toBeGreaterThan(2000);
    expect(l.until - l.at).toBe(3000);
    expect(l.text).toBe(line.text);
  });
  it('a line still waiting its turn is left alone; one hushed too long is dropped', () => {
    const later = { ...line, at: 5000 };
    expect(hushLine(later, 2000, true, 3000)).toBe(later);
    expect(hushLine(line, 1000 + LINE_HUSH_MAX_MS + 1, true, 3000)).toBeNull();
  });
});
