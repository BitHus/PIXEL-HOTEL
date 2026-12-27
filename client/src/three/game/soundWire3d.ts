// THE LIVING TAVERN SOUND WIRE: hands the 3D audio player (audio/audio3d.ts) what it cannot see by itself: how dark it is (birds or
// crickets outdoors) and, in the block realm, the block under the feet (footsteps by surface). Tavern, pour, night, toast and button
// sounds need no wire: audio3d already hears them (tavernLife3d onTavern, pour3d glug, night3d, the toast boxes, every button click).
// Call once from main.ts after the stage and the runs exist: setupSoundWire3d({ dark: () => townDark(stage.night), blockUnderFeet: ... }).
import { audio3d } from '../audio/audio3d.ts';
import { blockSurface } from '../audio/surfaces3d.ts';

export interface SoundWire3dHooks {
  /** How dark it is outdoors, 0 day .. 1 night: the CLOCK that lights the world, never stage.night alone (that starts at night, so noon had crickets). */
  dark(): number;
  /** The block id under the avatar's feet while in the block realm, else null (optional: without it the realm walks on grass). */
  blockUnderFeet?(): string | null;
  /** LW4 AREA SOUND (optional): the avatar's realm generator, seed and column while in the realm, else null. Needs realm3d to expose it. */
  areaProbe?(): { gen: number; seed: number; x: number; z: number } | null;
}

export function setupSoundWire3d(h: SoundWire3dHooks): void {
  // Asked several times a frame, and the hour is in no hurry: read once a second.
  let dark = 0;
  let readAt = -Infinity;
  audio3d.setDarkSource(() => {
    const now = performance.now();
    if (now - readAt >= 1000) {
      readAt = now;
      dark = h.dark();
    }
    return dark;
  });
  const under = h.blockUnderFeet;
  if (h.areaProbe) audio3d.setAreaSource(h.areaProbe);
  if (under) audio3d.setSurfaceSource(() => blockSurface(under()));
}
