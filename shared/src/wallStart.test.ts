import { describe, expect, it } from 'vitest';
import { createNewPlayer } from './newPlayer.ts';
import { planGhost, startNewPlacing } from './placing.ts';
import { wallBands } from './room.ts';
import { wallStartSpot } from './wallStart.ts';

// T13B-1: the first wall piece's ghost must start where it fits, and on screen when the caller can see a wall.
const s = createNewPlayer();
const tavern = s.rooms.find((r) => r.kind === 'shop')!;
const items = s.items.filter((i) => i.roomId === tavern.id);
const fits = (p: { x: number; y: number }) => planGhost(tavern, items, startNewPlacing('banner', p, null), true).ok;

/** The old start (build3d startPlacing before T13B-1): the view centre clamped into the nearest band. */
function oldStart(near: { x: number; y: number }) {
  let best = wallBands(tavern)[0]!;
  let bd = Infinity;
  for (const b of wallBands(tavern)) {
    const dx = near.x < b.x ? b.x - near.x : near.x > b.x + b.w ? near.x - (b.x + b.w) : 0;
    const dy = near.y < b.y ? b.y - near.y : near.y > b.y + b.h ? near.y - (b.y + b.h) : 0;
    if (dx * dx + dy * dy < bd) {
      best = b;
      bd = dx * dx + dy * dy;
    }
  }
  return { x: Math.min(best.x + best.w - 32 / 2, Math.max(best.x + 32 / 2, near.x)), y: best.y + best.h / 2 };
}

describe('wallStartSpot', () => {
  const nears: { x: number; y: number }[] = [];
  for (let x = -64; x <= tavern.w + 64; x += 48) for (let y = -192; y <= tavern.h; y += 96) nears.push({ x, y });

  it('always starts the banner on a spot where it fits, from anywhere in the tavern (the old clamp did not)', () => {
    const oldBad = nears.filter((n) => !fits(oldStart(n)));
    expect(oldBad.length).toBeGreaterThan(0); // the live bug: a red ghost on a wall where it cannot hang
    for (const n of nears) {
      const p = wallStartSpot(tavern, items, 'banner', n);
      expect(p).not.toBeNull();
      expect(fits(p!)).toBe(true);
    }
  });
  it('prefers a spot the player can see, then the nearest', () => {
    const near = { x: tavern.w / 2, y: 0 };
    const any = wallStartSpot(tavern, items, 'banner', near)!;
    const far = (p: { x: number }) => Math.abs(p.x - any.x) > 64;
    const left = wallStartSpot(tavern, items, 'banner', near, far)!;
    expect(far(left)).toBe(true);
    expect(fits(left)).toBe(true);
    expect(Math.abs(any.x - near.x)).toBeLessThanOrEqual(Math.abs(left.x - near.x));
    // nothing visible: still a valid spot (the nearest)
    expect(wallStartSpot(tavern, items, 'banner', near, () => false)).toEqual(any);
  });
  it('stops searching when the nearest wall spot fits and is visible', () => {
    const at = wallStartSpot(tavern, items, 'banner', { x: 120, y: 0 })!;
    const projected: { x: number; y: number }[] = [];
    const spot = wallStartSpot(tavern, items, 'banner', at, p => { projected.push(p); return true; });
    expect(spot).toEqual(at);
    expect(projected).toEqual([at]);
  });

  it('null for a piece that is not a wall piece', () => {
    expect(wallStartSpot(tavern, items, 'brewing_barrel', { x: 0, y: 0 })).toBeNull();
  });
});
