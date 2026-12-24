// What the drawn close looks know of the game: the weather outside and who stands there. The 3D game fills `drawnWorld`
// in (tavern/tavernLife3d.ts); the panels in ui/ only read it, so they never load three.js.
import { FAIR, type Outside } from './sky.ts';

export const drawnWorld: { outside(): Outside; cook(): { skin: string; shirt: string } } = {
  outside: () => FAIR,
  cook: () => ({ skin: '#f0c8a0', shirt: '#b0474c' }),
};
