import { describe, expect, it } from 'vitest';
import { walkHint, walkLine } from './guideWalkText.ts';

describe('guide walk text', () => {
  it('follows the move mode and leaves other steps alone', () => {
    expect(walkLine('walk', 'joystick', 'Tap to walk across the grass')).toBe('Drag the stick to walk');
    expect(walkLine('walk', 'tap', 'Tap to walk across the grass')).toBe('Tap to walk across the grass');
    expect(walkLine('walk', 'both', 'x').split(' ').length).toBeLessThanOrEqual(8);
    expect(walkLine('walk', 'both', 'x')).not.toContain('stick'); // tutorial 10 Dec: no stick on screen until a thumb drags
    expect(walkLine('punch', 'joystick', 'Hold to punch')).toBe('Hold to punch');
    expect(walkHint('walk', 'tap', 'h')).toBe('h');
    expect(walkHint('walk', 'joystick', 'h')).not.toBe('h');
    expect(walkHint('walk', 'both', 'h')).toContain('on the left');
    expect(walkHint('walk', 'both', 'h', 'right')).toContain('on the right');
    expect(walkHint('walk', 'joystick', 'h', 'right')).toContain('right side');
  });
});
