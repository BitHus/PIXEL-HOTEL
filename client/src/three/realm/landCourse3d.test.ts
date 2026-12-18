import { describe, expect, it } from 'vitest';
import { courseHand } from './landCourse3d.ts';

// PK1 MUG IN HAND (19 Dec): the pretend delivery's mug goes into a free hand at the start and only the mug is put away at the end.
describe('courseHand', () => {
  it('takes the mug into a free hand when a run starts', () => {
    expect(courseHand(true, null)).toBe('mug');
  });
  it('never takes a bucket or can out of the hand', () => {
    expect(courseHand(true, 'bucket_full')).toBeUndefined();
    expect(courseHand(true, 'can')).toBeUndefined();
  });
  it('puts only the mug away when the run ends', () => {
    expect(courseHand(false, 'mug')).toBeNull();
    expect(courseHand(false, 'bucket')).toBeUndefined();
    expect(courseHand(false, null)).toBeUndefined();
  });
});
