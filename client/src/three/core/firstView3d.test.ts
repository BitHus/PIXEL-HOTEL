import { describe, expect, it } from 'vitest';
import { phoneZoomCentre } from './firstView3d.ts';

describe('phone zoom-in centre', () => {
  const avatar = { x: 2, z: 9 };
  const work = (): { x: number; z: number } => ({ x: 6, z: 3 });
  it('TESTER 2 DEC #9: a room switch (back from the realm) centres the own avatar, never the work pieces', () => {
    expect(phoneZoomCentre(true, null, work, avatar)).toEqual(avatar);
    expect(phoneZoomCentre(true, { x: 1, z: 1 }, work, avatar)).toEqual(avatar);
  });
  it('the first view keeps its start focus, else the avatar + work box', () => {
    expect(phoneZoomCentre(false, { x: 1, z: 1 }, work, avatar)).toEqual({ x: 1, z: 1 });
    expect(phoneZoomCentre(false, null, work, avatar)).toEqual({ x: 6, z: 3 });
  });
});
