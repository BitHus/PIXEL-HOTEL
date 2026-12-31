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
    expect(inventorySpan(800, 102, 60, 68)).toBe(438); // a big screen's larger cells
    // Never under 120.
    expect(inventorySpan(200, 52, 60)).toBe(120);
  });

  it('the chat sheet is about 40% of the screen, 120..360', () => {
    expect(chatSpan(780)).toBe(312);
    expect(chatSpan(200)).toBe(120);
    expect(chatSpan(1200)).toBe(360);
  });
});

describe('drawer presses', () => {
  type L = (e: unknown) => void;
  /** Fires in order: the window hears every pointer event, the grab area only those over it. */
  const target = () => {
    const l = new Map<string, Set<L>>();
    return {
      style: {} as Record<string, string>,
      setPointerCapture: () => {},
      setTimeout: () => 0,
      addEventListener: (n: string, f: L) => void (l.get(n) ?? l.set(n, new Set()).get(n)!).add(f),
      removeEventListener: (n: string, f: L) => void l.get(n)?.delete(f),
      fire: (n: string, e: unknown) => [...(l.get(n) ?? [])].forEach((f) => f(e)),
    };
  };
  const setup = async () => {
    const win = target();
    vi.stubGlobal('window', win);
    const { createDrawer } = await import('./drawer3d.ts');
    const seen = { p: -1 };
    const d = createDrawer({ side: 'bottom', span: () => 300, apply: (p) => void (seen.p = p) });
    const el = target();
    d.grab(el as unknown as HTMLElement);
    const down = (id: number, type = 'touch') => el.fire('pointerdown', { pointerId: id, clientX: 0, clientY: 500, pointerType: type, button: 0, buttons: 1, timeStamp: 0 });
    const move = (id: number, y: number, type = 'touch', buttons = 1) => win.fire('pointermove', { pointerId: id, clientX: 0, clientY: y, pointerType: type, buttons });
    const up = (id: number) => win.fire('pointerup', { pointerId: id, timeStamp: 50 });
    return { d, seen, down, move, up };
  };

  it('F12: after abandonDrag a new press on the handle works again', async () => {
    const { d, seen, down, move, up } = await setup();
    down(1);
    move(1, 350); // half dragged, then the tab hides
    expect(d.dragging).toBe(true);
    d.abandonDrag!();
    expect(d.dragging).toBe(false);
    expect(d.isOpen).toBe(false);
    expect(seen.p).toBe(0);
    down(2); // would have been ignored while the old drag was stuck
    move(2, 100);
    expect(d.dragging).toBe(true);
    up(2);
    expect(d.isOpen).toBe(true);
  });

  it('HUD 28 DEC: a quick mouse pull whose first move is already off the 22 px handle still opens it', async () => {
    const { d, down, move, up } = await setup();
    down(1, 'mouse');
    move(1, 440, 'mouse'); // 60 px up in one event: over the world, not over the handle
    expect(d.dragging).toBe(true);
    move(1, 200, 'mouse');
    up(1);
    expect(d.isOpen).toBe(true);
    expect(d.dragging).toBe(false);
  });

  it('HUD 28 DEC: a mouse release nobody heard does not leave the drawer stuck to the pointer', async () => {
    const { d, seen, down, move } = await setup();
    down(1, 'mouse');
    move(1, 440, 'mouse');
    move(1, 300, 'mouse', 0); // the button is up by now
    expect(d.dragging).toBe(false);
    expect(seen.p).toBe(0);
  });
});
