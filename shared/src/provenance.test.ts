import { describe, expect, it } from 'vitest';
import { provenanceText } from './provenance.ts';

const DEC3 = Date.UTC(2026, 11, 3, 23, 59);
describe('provenanceText', () => {
  it('names the first day and the count from Player.seen', () => {
    expect(provenanceText({ moonwell: { count: 12, firstSeenAt: DEC3 } }, 'moonwell')).toBe('Yours since 3 Dec 2026 · 12 found');
    expect(provenanceText({ glass: { count: 1, firstSeenAt: DEC3 } }, 'glass')).toBe('Yours since 3 Dec 2026 · 1 found');
  });
  it('says nothing for an unknown id, a met-only entry (count 0), a bad time or a counter key', () => {
    expect(provenanceText({}, 'glass')).toBeNull();
    expect(provenanceText({ glass: { count: 0, firstSeenAt: DEC3 } }, 'glass')).toBeNull();
    expect(provenanceText({ glass: { count: 2, firstSeenAt: Number.NaN } }, 'glass')).toBeNull();
    expect(provenanceText({ 'enemy:slime': { count: 5, firstSeenAt: DEC3 } }, 'enemy:slime')).toBeNull();
  });
});
