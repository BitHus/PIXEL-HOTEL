import { describe, expect, it } from 'vitest';
import { GLOW_SHELL_NIGHT, glowShellOpacity, landGlowColor } from './realmGlow3d.ts';

describe('land glow shell (D27 on the land)', () => {
  it('glowing blocks get a colour, plain blocks and the lantern toy do not', () => {
    expect(landGlowColor('glowshroom')).not.toBeNull();
    expect(landGlowColor('lava_glass')).not.toBeNull();
    expect(landGlowColor('stone')).toBeNull();
    expect(landGlowColor('lantern_block')).toBeNull(); // a toy with its own panes and lights
    expect(landGlowColor(null)).toBeNull();
  });
  it('the shell follows the dusk share, clamped', () => {
    expect(glowShellOpacity(1)).toBe(GLOW_SHELL_NIGHT);
    expect(glowShellOpacity(0.25)).toBeCloseTo(GLOW_SHELL_NIGHT * 0.25);
    expect(glowShellOpacity(3)).toBe(GLOW_SHELL_NIGHT);
    expect(glowShellOpacity(-1)).toBe(0);
  });
});
