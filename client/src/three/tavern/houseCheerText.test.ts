import { describe, expect, it } from 'vitest';
import { houseMarksLine, markToast } from './houseCheerText.ts';

describe('D-TR2 + D-TR15 texts', () => {
  it('lists the earned marks out of all', () => {
    const marks = [
      { id: 'packed_4' as const, name: 'Busy Tables', text: '', earned: true },
      { id: 'packed_8' as const, name: 'Packed House', text: '', earned: false },
    ];
    expect(houseMarksLine({ marks })).toBe('Marks 1 / 2: Busy Tables');
    expect(houseMarksLine({ marks: marks.map((m) => ({ ...m, earned: false })) })).toBe('Marks 0 / 2');
    expect(houseMarksLine({ marks: [] })).toBe('');
  });

  it('the mark toast names the xp', () => {
    expect(markToast('Full House', 10)).toBe('House mark: Full House! +10 xp');
  });
});
