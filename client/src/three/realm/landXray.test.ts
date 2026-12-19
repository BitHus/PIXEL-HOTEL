import { describe, expect, it } from 'vitest';
import { shallowCoverOnly } from './landXray.ts';

/** A flat land with its top at y 4 (cells y <= 4 solid), plus extra solid / air cells. */
function land(extra: Record<string, boolean> = {}) {
  return (x: number, y: number, z: number): boolean => extra[`${x},${y},${z}`] ?? y <= 4;
}
const camSouth = { dx: 0, dz: 8 }; // the usual view: camera toward +z, above

describe('shallowCoverOnly (TESTER 19 DEC D #1: no cyan ghost body in a one-block pit)', () => {
  it('a one-block pit: the rim covers only the legs, the silhouette stays off', () => {
    const pit = land({ '10,4,10': false }); // dug one block: the feet stand at y 4 inside the hole
    expect(shallowCoverOnly(pit, { x: 10, y: 4, z: 10 }, camSouth.dx, camSouth.dz)).toBe(true);
  });

  it('standing on flat ground: no cover, nothing to switch off', () => {
    expect(shallowCoverOnly(land(), { x: 10, y: 5, z: 10 }, camSouth.dx, camSouth.dz)).toBe(false);
  });

  it('a two-deep pit or a two-high wall in front: the head is covered too, the silhouette stays on', () => {
    const deep = land({ '10,4,10': false, '10,3,10': false });
    expect(shallowCoverOnly(deep, { x: 10, y: 3, z: 10 }, camSouth.dx, camSouth.dz)).toBe(false);
    const wall = land({ '10,5,11': true, '10,6,11': true });
    expect(shallowCoverOnly(wall, { x: 10, y: 5, z: 10 }, camSouth.dx, camSouth.dz)).toBe(false);
  });

  it('a block BEHIND the doll (away from the camera) is not cover', () => {
    const behind = land({ '10,5,9': true });
    expect(shallowCoverOnly(behind, { x: 10, y: 5, z: 10 }, camSouth.dx, camSouth.dz)).toBe(false);
  });

  it('follows a turned camera: the rim on the camera side counts, diagonals included', () => {
    const rimEast = land({ '11,5,10': true });
    expect(shallowCoverOnly(rimEast, { x: 10, y: 5, z: 10 }, 8, 0)).toBe(true);
    expect(shallowCoverOnly(rimEast, { x: 10, y: 5, z: 10 }, -8, 0)).toBe(false);
    const rimDiag = land({ '11,5,11': true });
    expect(shallowCoverOnly(rimDiag, { x: 10, y: 5, z: 10 }, 6, 6)).toBe(true);
  });

  it('the camera straight above: never switches the silhouette off', () => {
    const pit = land({ '10,4,10': false });
    expect(shallowCoverOnly(pit, { x: 10, y: 4, z: 10 }, 0, 0)).toBe(false);
  });
});
