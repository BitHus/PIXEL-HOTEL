// T13B-11: a player turn swings the camera target round the avatar so the avatar keeps its screen spot.
import { describe, expect, it } from 'vitest';
import { cameraOffset, ISO_PITCH, turnAbout } from './isoCamera.ts';

/** The avatar's place in the camera's own ground frame (right, forward) for a target and a yaw: what decides its screen spot. */
function viewOf(p: { x: number; z: number }, target: { x: number; z: number }, yaw: number): { r: number; f: number } {
  const o = cameraOffset(yaw);
  const flat = Math.hypot(o.x, o.z);
  const fx = -o.x / flat;
  const fz = -o.z / flat;
  const dx = p.x - target.x;
  const dz = p.z - target.z;
  return { r: dx * -fz + dz * fx, f: dx * fx + dz * fz };
}

describe('turnAbout (T13B-11)', () => {
  it('keeps the pivot on the same spot in the view for any turn', () => {
    const avatar = { x: 9, z: 15.5 };
    const target = { x: 12.4, z: 11 };
    for (const yaw of [Math.PI / 4, 1, -2.2]) {
      const before = viewOf(avatar, target, yaw);
      for (const d of [0.3, -1.1, Math.PI / 2, Math.PI]) {
        const after = viewOf(avatar, turnAbout(target, avatar, d), yaw + d);
        expect(after.r).toBeCloseTo(before.r, 9);
        expect(after.f).toBeCloseTo(before.f, 9);
      }
    }
    expect(ISO_PITCH).toBeGreaterThan(0);
  });

  it('a turn by 0 changes nothing and turning back undoes it', () => {
    const p = { x: 3, z: -4 };
    const t = { x: 7.5, z: 2 };
    expect(turnAbout(t, p, 0)).toEqual(t);
    const back = turnAbout(turnAbout(t, p, 0.8), p, -0.8);
    expect(back.x).toBeCloseTo(t.x, 9);
    expect(back.z).toBeCloseTo(t.z, 9);
  });
});
