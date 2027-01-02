import { expect, it } from 'vitest';
import { CARD_MAX_MS } from './config.ts';
import { fieldCardMs } from './fieldCard.ts';
import { readingMs, shortTextMs } from './text.ts';

it('keeps a plain plant status brief and gives extra lines their reading time', () => {
  const status = { title: 'Turnip', stageText: 'Growing', timeText: 'Ready in about 3 min', lines: [] };
  expect(fieldCardMs(status)).toBe(shortTextMs('Turnip Growing Ready in about 3 min', CARD_MAX_MS));
  const lines = ['Companion', 'Used in the tavern'];
  const duration = fieldCardMs({ ...status, lines });
  expect(duration).toBe(readingMs(lines.join(' ')));
  expect(duration).toBeGreaterThan(CARD_MAX_MS);
});
