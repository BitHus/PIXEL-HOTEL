import { describe, expect, it } from 'vitest';
import { edgeArrowSpot } from './guideEdgeBuild.ts';

describe('P8 guide edge arrow in build mode', () => {
  it('is hidden while building, so it never lands on the Pieces chip', () => {
    expect(edgeArrowSpot({ x: 5, y: 900 }, true)).toBeNull();
  });
  it('is kept in play mode', () => {
    expect(edgeArrowSpot({ x: 5, y: 900 }, false)).toEqual({ x: 5, y: 900 });
    expect(edgeArrowSpot(null, false)).toBeNull();
  });
});
