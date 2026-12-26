import { describe, expect, it } from 'vitest';
import { setHidden } from './dom.ts';

describe('setHidden', () => {
  it('writes only a change: a clock that says the same again costs the browser nothing', () => {
    let writes = 0;
    let value = false;
    const e = { get hidden() { return value; }, set hidden(v: boolean) { value = v; writes++; } } as HTMLElement;
    for (const on of [false, true, true, true, false, false]) setHidden(e, on);
    expect(value).toBe(false);
    expect(writes).toBe(2);
  });
});
