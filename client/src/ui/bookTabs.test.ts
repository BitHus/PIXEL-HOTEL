import { expect, it } from 'vitest';
import { familyIconUrls } from '../three/core/familyIcons.ts';
import { TAB_ITEMS } from './bookPanel.ts';

it('every Book tab wears a bag picture of its own', () => {
  const pictures = familyIconUrls();
  const ids = Object.values(TAB_ITEMS);
  for (const id of ids) expect(pictures.has(id), id).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
