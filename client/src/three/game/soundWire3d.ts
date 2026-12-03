// THE LIVING TAVERN SOUND WIRE: hands the 3D audio player (audio/audio3d.ts) what it cannot see by itself: day or night (birds or
// crickets outdoors) and, in the block realm, the block under the feet (footsteps by surface). Tavern, pour, night, toast and button
// sounds need no wire: audio3d already hears them (tavernLife3d onTavern, pour3d glug, night3d, the toast boxes, every button click).
// Call once from main.ts after the stage and the runs exist: setupSoundWire3d({ night: () => stage.night, blockUnderFeet: ... }).
import { audio3d } from '../audio/audio3d.ts';
import { blockSurface } from '../audio/surfaces3d.ts';

export interface SoundWire3dHooks {
  /** True while the world shows night (stage.night). */
  night(): boolean;
  /** The block id under the avatar's feet while in the block realm, else null (optional: without it the realm walks on grass). */
  blockUnderFeet?(): string | null;
  /** LW4 AREA SOUND (optional): the avatar's realm generator, seed and column while in the realm, else null. Needs realm3d to expose it. */
  areaProbe?(): { gen: number; seed: number; x: number; z: number } | null;
}

export function setupSoundWire3d(h: SoundWire3dHooks): void {
  audio3d.setNightSource(h.night);
  const under = h.blockUnderFeet;
  if (h.areaProbe) audio3d.setAreaSource(h.areaProbe);
  if (under) audio3d.setSurfaceSource(() => blockSurface(under()));
}
