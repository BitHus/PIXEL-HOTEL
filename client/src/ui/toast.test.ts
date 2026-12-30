// T15-3: the toast's look from its words; a cheer never wears the red 'refused' X.
import { describe, expect, it, vi } from 'vitest';
import { createToast, toastKind } from './toast.ts';
import { holdToasts } from './toastHold.ts';
import { gemCrystalUrl } from './gemCrystal.ts';
import { handInToast } from '../three/tavern/commissionText.ts';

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
    const ribbon = {};
    holdToasts(ribbon, true);
    toast(notice);
    toast.clear?.(notice);
    holdToasts(ribbon, false);
    expect(box.hidden).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe('toastKind', () => {
  it.each([
    ['Book reward: +500 gems.', 500, 500],
    ['Quest done: +25 gems, +1 carnival ticket.', 25, 25],
    ['Job done: +100 gems, +1 Turnip.', 100, 100],
    [handInToast(22,16,1), 22, 10],
    ['Guide: +1 gems.', 1, 1],
  ] as const)('shows the received gem for %s', (text, reward, tier) => {
    const kind = toastKind(text);
    expect(kind).toEqual({ icon:'gem', tone:'good', reward });
    expect(gemCrystalUrl(kind.reward)).toBe(gemCrystalUrl(tier));
  });
  it('leaves gold, non-money rewards, sales and refusals alone', () => {
    expect(toastKind('+100 gold.')).toEqual({ icon:'coin', tone:'good' });
    expect(toastKind('Guide: +25 gems.').icon).toBe('gem');
    expect(toastKind('Something glints: Gold vein!').icon).toBe('journal');
    expect(toastKind('Smelted a gold bar.').icon).toBe('journal');
    expect(toastKind('A golden arrangement.').icon).toBe('journal');
    expect(toastKind('A gemstone.').icon).toBe('journal');
    expect(toastKind('Sold for 25 gold.').icon).toBe('coin');
    expect(toastKind('Quest done: +25 gold.').reward).toBeUndefined();
    expect(toastKind('Quest done: +1 carnival ticket.').reward).toBeUndefined();
    expect(toastKind('Job done: +1 Gem.').reward).toBeUndefined();
    expect(toastKind('Not enough gems.').icon).toBe('refused');
    expect(toastKind('Sold for 500 gems.').reward).toBeUndefined();
  });
  it('a rusty key opening nothing is still a catch', () => {
    expect(toastKind('Caught: Rusty key. It opens nothing you know of. Yet.').tone).toBe('good');
  });

  it('a house mark or a full-house cheer is good news with a star', () => {
    expect(toastKind('House mark: Full House! +10 xp')).toEqual({ icon: 'star', tone: 'good' });
    expect(toastKind('Full house! The whole room cheers.')).toEqual({ icon: 'star', tone: 'good' });
  });

  it('28 DEC: a batch in your bag is good news, also when the taps have no room', () => {
    for (const rest of ['The taps are full.', 'No matching or free tap.']) expect(toastKind(`7 × Root ale in your bag. ${rest}`)).toEqual({ icon: 'bag', tone: 'good' });
  });

  it('a full bag and a refusal still warn', () => {
    expect(toastKind('Your bag is full.').tone).toBe('warn');
    expect(toastKind('Not enough gems.').icon).toBe('refused');
  });
});

it('28 DEC: a newer tool offer takes the place of one that waited for the map, and never comes back after it is taken', () => {
  vi.useFakeTimers();
  const node = () => Object.assign(new EventTarget(), {
    hidden: false, dataset: {}, style: { setProperty() {} }, className: '', textContent: '', kids: [] as unknown[],
    classList: { add() {}, remove() {}, contains: () => false }, setAttribute() {}, removeAttribute() {}, appendChild() {},
    append(this: { kids: unknown[] }, ...k: unknown[]) { this.kids.push(...k); }, replaceChildren(this: { kids: unknown[] }, ...k: unknown[]) { this.kids = k; },
  });
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  vi.stubGlobal('document', { createElement: node, createElementNS: node, createTextNode: node });
  try {
    let box!: ReturnType<typeof node>;
    const toast = createToast({ appendChild: (e: unknown) => { box = e as typeof box; } } as unknown as HTMLElement);
    const words = (): unknown => (box.kids[1] as ReturnType<typeof node>).kids[0];
    const offer = (label: string) => ({ label, topic: 'tool-offer', run: () => {} });
    const map = {};
    toast('Sword', offer('Take it'));
    holdToasts(map, true);
    expect(box.hidden).toBe(true);
    toast('Pickaxe', offer('Take it'));
    holdToasts(map, false);
    expect([box.hidden, words()]).toEqual([false, 'Pickaxe']);
    (box.kids[2] as EventTarget).dispatchEvent(new Event('click'));
    vi.advanceTimersByTime(10_000);
    expect([box.hidden, words()]).toEqual([true, 'Pickaxe']);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
