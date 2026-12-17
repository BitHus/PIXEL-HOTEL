// T15-3: the toast's look from its words; a cheer never wears the red 'refused' X.
import { describe, expect, it, vi } from 'vitest';
import { createToast, toastKind } from './toast.ts';

it('dismisses only the original put-away notice, leaving later messages and actions intact', () => {
  const node = () => Object.assign(new EventTarget(), {
    hidden: false, dataset: {}, style: { setProperty() {} }, classList: { add() {}, remove() {} },
    setAttribute() {}, appendChild() {}, append() {}, replaceChildren() {},
  });
  const clearTimeout = vi.fn();
  vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout });
  vi.stubGlobal('document', { createElement: node, createElementNS: node, createTextNode: node });
  try {
    let box!: HTMLElement;
    const toast = createToast({ appendChild: (el: HTMLElement) => { box = el; } } as unknown as HTMLElement);
    const notice = [{ name: 'Plank fence', rank: 'common' }, ' put away.'] as const;
    toast(notice);
    toast.clear?.(notice);
    expect(box.hidden).toBe(true);
    for (const later of ['Reward received.', 'Not enough gems.', [...notice]]) {
      toast(notice);
      toast(later);
      clearTimeout.mockClear();
      toast.clear?.(notice);
      expect(box.hidden).toBe(false);
      expect(clearTimeout).not.toHaveBeenCalled();
    }
    toast(notice);
    toast('1 × Grilled perch collected.', { label: 'Carry to hatch', keepDuringDoubleTap: true, run: () => {} });
    clearTimeout.mockClear();
    toast.clear?.(notice);
    expect(box.hidden).toBe(false);
    expect(clearTimeout).not.toHaveBeenCalled();
    toast(notice, { label: 'Undo', run: () => {} });
    toast.clear?.(notice);
    expect(box.hidden).toBe(false);
    toast.clear?.();
    expect(box.hidden).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe('toastKind', () => {
  it('a rusty key opening nothing is still a catch', () => {
    expect(toastKind('Caught: Rusty key. It opens nothing you know of. Yet.').tone).toBe('good');
  });

  it('a house mark or a full-house cheer is good news with a star', () => {
    expect(toastKind('House mark: Full House! +10 xp')).toEqual({ icon: 'star', tone: 'good' });
    expect(toastKind('Full house! The whole room cheers.')).toEqual({ icon: 'star', tone: 'good' });
  });

  it('a full bag and a refusal still warn', () => {
    expect(toastKind('Your bag is full.').tone).toBe('warn');
    expect(toastKind('Not enough gems.').icon).toBe('refused');
  });
});
