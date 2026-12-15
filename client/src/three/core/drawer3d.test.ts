import { describe, expect, it, vi } from 'vitest';
import { chatSpan, DRAWER_FLICK_PX_MS, dragProgress, inventorySpan, isTap, openSpeed, releaseVelocity, snapOpen } from './drawer3d.ts';

describe('drawer snap maths', () => {
  it('a bottom drawer opens as the finger goes up, a top drawer as it goes down', () => {
    expect(dragProgress(0, -100, 400, 'bottom')).toBeCloseTo(0.25);
    expect(dragProgress(0, 100, 400, 'top')).toBeCloseTo(0.25);
    expect(dragProgress(1, 100, 400, 'bottom')).toBeCloseTo(0.75);
    expect(dragProgress(1, -100, 400, 'top')).toBeCloseTo(0.75);
  });

  it('progress stays inside 0..1 and survives a zero span', () => {
    expect(dragProgress(0, 500, 400, 'bottom')).toBe(0);
    expect(dragProgress(0, -900, 400, 'bottom')).toBe(1);
    expect(dragProgress(0.4, 50, 0, 'top')).toBe(0.4);
  });

  it('a slow release snaps by the half-way mark', () => {
    expect(snapOpen(0.49, 0, 'bottom')).toBe(false);
    expect(snapOpen(0.5, 0, 'bottom')).toBe(true);
    expect(snapOpen(0.7, 0.1, 'top')).toBe(true);
    expect(snapOpen(0.3, -0.1, 'top')).toBe(false);
  });

  it('a flick decides by its direction alone', () => {
    // Bottom drawer: a fast flick up (vy < 0) opens even from 10%, a fast flick down closes even from 90%.
    expect(snapOpen(0.1, -DRAWER_FLICK_PX_MS, 'bottom')).toBe(true);
    expect(snapOpen(0.9, DRAWER_FLICK_PX_MS, 'bottom')).toBe(false);
    // Top drawer: the other way round.
    expect(snapOpen(0.1, 1, 'top')).toBe(true);
    expect(snapOpen(0.9, -1, 'top')).toBe(false);
    expect(openSpeed(-2, 'bottom')).toBe(2);
    expect(openSpeed(-2, 'top')).toBe(-2);
  });

  it('the release speed looks at the last 100 ms only', () => {
    expect(releaseVelocity([])).toBe(0);
    expect(releaseVelocity([{ t: 0, y: 10 }])).toBe(0);
    // A slow start, then 100 px in the last 50 ms: 2 px/ms.
    const s = [
      { t: 0, y: 0 },
      { t: 280, y: 10 },
      { t: 350, y: 10 },
      { t: 400, y: 110 },
    ];
    expect(releaseVelocity(s)).toBeCloseTo(2);
    // Held still at the end: the speed falls off.
    expect(releaseVelocity([...s, { t: 600, y: 110 }])).toBe(0);
  });

  it('a tap is short and still', () => {
    expect(isTap(3, 120)).toBe(true);
    expect(isTap(9, 120)).toBe(false);
    expect(isTap(0, 400)).toBe(false);
  });

  it('the inventory is about 60% of a tall screen and never reaches the top bar', () => {
    // Phone portrait 780 tall, a 52 px hotbar: 60% = 468, minus the bar row.
    expect(inventorySpan(780, 52, 60)).toBe(416);
    // Phone landscape 360 tall: 60% leaves too little, the sheet takes what is left under the top bar.
    const land = inventorySpan(360, 52, 60);
    expect(land).toBe(Math.round(360 * 0.55) - 52);
    expect(land + 52 + 60).toBeLessThanOrEqual(360);
    // A tall phone (915) stops at the cap instead of a half-empty sheet.
    expect(inventorySpan(915, 52, 60)).toBe(440);
    // Never under 120.
    expect(inventorySpan(200, 52, 60)).toBe(120);
  });

  it('the chat sheet is about 40% of the screen, 120..360', () => {
    expect(chatSpan(780)).toBe(312);
    expect(chatSpan(200)).toBe(120);
    expect(chatSpan(1200)).toBe(360);
  });
});

describe('F12 a press cut off by a tab switch does not wedge the drawer', () => {
  type L = (e: unknown) => void;
  const fakeEl = () => {
    const l: Record<string, L> = {};
    return { style: {} as Record<string, string>, addEventListener: (n: string, f: L) => void (l[n] = f), setPointerCapture: () => {}, removeEventListener: () => {}, l };
  };
  it('after abandonDrag a new press on the handle works again', async () => {
    vi.stubGlobal('window', { setTimeout: () => 0, addEventListener: () => {} });
    const { createDrawer } = await import('./drawer3d.ts');
    let progress = -1;
    const d = createDrawer({ side: 'bottom', span: () => 300, apply: (p) => void (progress = p) });
    const el = fakeEl();
    d.grab(el as unknown as HTMLElement);
    const down = (id: number) => el.l.pointerdown!({ pointerId: id, clientX: 0, clientY: 500, pointerType: 'touch', button: 0, timeStamp: 0 });
    down(1);
    el.l.pointermove!({ pointerId: 1, clientX: 0, clientY: 350, pointerType: 'touch' }); // half dragged, then the tab hides
    expect(d.dragging).toBe(true);
    d.abandonDrag!();
    expect(d.dragging).toBe(false);
    expect(d.isOpen).toBe(false);
    expect(progress).toBe(0);
    down(2); // would have been ignored while the old drag was stuck
    el.l.pointermove!({ pointerId: 2, clientX: 0, clientY: 100, pointerType: 'touch' });
    expect(d.dragging).toBe(true);
    el.l.pointerup!({ pointerId: 2, timeStamp: 50 });
    expect(d.isOpen).toBe(true);
  });
});
