import { expect, it } from 'vitest';
import { createAgainMemory } from './againMemory.ts';

it('repeats what this machine made, else what was made last anywhere', () => {
  const m = createAgainMemory<string>();
  expect(m.last(1)).toBeUndefined();
  m.note(1, 'a', 'stew');
  expect([m.last(1), m.last(2), m.last(null)]).toEqual(['stew', 'stew', undefined]);
  m.note(2, 'b', 'soup');
  m.note(1, 'a', 'stew'); // the same batch, read again: not newer than the soup
  expect([m.last(1), m.last(2), m.last(3)]).toEqual(['stew', 'soup', 'soup']);
});
