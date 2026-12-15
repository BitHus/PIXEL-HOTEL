import { describe, expect, it } from 'vitest';
import { bagGainNames, keepToast } from './layoutBagNote.ts';

describe('T15B-2 the Keep mine toast names what went to the bag', () => {
  const name = (id: string) => ({ bar_stool: 'Bar stool', lamp: 'Candle stand' })[id] ?? id;
  it('only the new pieces, counted', () => {
    const before = [{ uid: 1 }];
    const after = [{ uid: 1, typeId: 'lamp' }, { uid: 7, typeId: 'bar_stool' }, { uid: 8, typeId: 'bar_stool' }];
    expect(bagGainNames(before, after, name)).toBe('Bar stool x2');
    expect(keepToast(bagGainNames(before, after, name))).toBe('Moved in. In your bag: Bar stool x2.');
  });
  it('nothing new = everything fits', () => {
    expect(keepToast(bagGainNames([{ uid: 1 }], [{ uid: 1, typeId: 'lamp' }], name))).toBe('Moved in. Everything still fits.');
  });
});
