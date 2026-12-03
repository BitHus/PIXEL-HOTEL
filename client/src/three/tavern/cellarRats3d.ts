// F4 CELLAR RATS (3D, minimal): the rat round as a small HTML overlay on the cellar view. The rules are shared/src/cellarRats.ts (rollRats, tapRat,
// ratsStatus); this file only draws the mice (little round buttons with a tiny hat that run left to right toward the kegs along their lane),
// feeds taps into tapRat and reports the result. NOT WIRED: nothing calls start() yet. HOOKS NEEDED (see NEWS): a GameAPI call
// finishCellarRats(round, elapsedMs) -> finishRats + save, and a caller that checks ratsRefusal(state) === null while the player stands in the cellar
// on a night, then start()s with rollRats(ratsSeed(state)) and shows ratsLine(result, drinkName) as a toast.
import { RATS_LANES, ratProgress, ratsRoundMs, ratsStatus, tapRat, type RatsRound, type RatsStatus } from '@pixel-hotel/shared';

export interface CellarRats3dHooks {
  /** Where the overlay goes (the 3D view's HUD layer). */
  parent: HTMLElement;
  /** Called once when the round is over: the final round (with caughtMs) and its elapsed time. */
  onDone(round: RatsRound, elapsedMs: number, status: Exclude<RatsStatus, 'running'>): void;
  /** Clock in ms (performance.now by default). */
  now?: () => number;
}

/** The lane's vertical place as a fraction of the overlay height (pure, tested). */
export function laneY(lane: number): number {
  return (lane + 0.5) / RATS_LANES;
}

/** Runs one round; returns a stop function (removes the overlay without reporting). */
export function startCellarRats3d(round: RatsRound, h: CellarRats3dHooks): () => void {
  const now = h.now ?? (() => performance.now());
  const root = document.createElement('div');
  root.className = 'cellar-rats';
  root.style.cssText = 'position:absolute;inset:18% 6% 30% 6%;pointer-events:none;z-index:30;';
  const kegs = document.createElement('div');
  kegs.textContent = 'Kegs';
  kegs.style.cssText = 'position:absolute;right:0;top:0;bottom:0;width:12%;display:flex;align-items:center;justify-content:center;background:rgba(80,50,20,.55);border-radius:8px;color:#f3d9a4;font-family:var(--font);';
  root.append(kegs);
  const els = new Map<number, HTMLButtonElement>();
  let cur = round;
  let done = false;
  const t0 = now();
  for (const r of round.rats) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = '\u{1F42D}';
    b.setAttribute('aria-label', 'Catch the mouse');
    b.style.cssText = `position:absolute;top:${laneY(r.lane) * 100}%;left:0;width:48px;height:48px;margin-top:-24px;border-radius:50%;border:2px solid #3a2a1a;background:#c9a77a;font-size:26px;pointer-events:auto;display:none;touch-action:manipulation;`;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cur = tapRat(cur, r.id, now() - t0);
    });
    els.set(r.id, b);
    root.append(b);
  }
  h.parent.append(root);
  let raf = 0;
  const frame = (): void => {
    const el = now() - t0;
    const track = root.clientWidth * 0.88 - 48;
    for (const r of cur.rats) {
      const b = els.get(r.id)!;
      const p = ratProgress(r, el);
      b.style.display = p === null ? 'none' : 'block';
      if (p !== null) b.style.left = `${p * track}px`;
    }
    const status = ratsStatus(cur, el);
    if (status !== 'running' || el > ratsRoundMs(cur) + 500) {
      if (!done) {
        done = true;
        root.remove();
        h.onDone(cur, el, status === 'won' ? 'won' : 'lost');
      }
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    done = true;
    cancelAnimationFrame(raf);
    root.remove();
  };
}
