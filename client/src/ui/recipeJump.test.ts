import { describe, expect, it, vi } from 'vitest';
import { jumpToRecipe } from './recipeJump.ts';

describe('weekly favourite shortcut', () => {
  it('moves just the panel from the current scroll and focuses the card without a second scroll', () => {
    const body = { scrollTop: 140, getBoundingClientRect: () => ({ top: 90 }) as DOMRect };
    const focus = vi.fn();
    const card = { focus, getBoundingClientRect: () => ({ top: 900 - body.scrollTop }) as DOMRect };
    jumpToRecipe(body, card);
    expect(body.scrollTop).toBe(790);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    jumpToRecipe(body, card);
    expect(body.scrollTop).toBe(790);
  });

  it('does not overscroll above a recipe near the beginning', () => {
    const body = { scrollTop: 0, getBoundingClientRect: () => ({ top: 42 }) as DOMRect };
    jumpToRecipe(body, { focus: vi.fn(), getBoundingClientRect: () => ({ top: 54 }) as DOMRect });
    expect(body.scrollTop).toBe(0);
  });
});
