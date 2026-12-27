// SQ8 TOWN SOUND, the square's side: reads where the sounds are from the town data and tells audio3d every frame where you stand.
// addTownSound wraps the square's Place3d: update = hear the town, leave = silence. (audio3d also silences it by itself when the frames
// stop coming, e.g. a run or the land opening over the square.) No rules, no Web Audio here.
import { BUILD_CELL, fountainRect, getStall, squareTavernDoorRect, TOWN, townGround, waterRuns, type Point } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { townSurface, type TownSoundMap } from '../audio/townMix.ts';
import { ANVIL } from './stallMarks.ts';
import type { Place3d } from '../game/places3d.ts';

/** The sound spots of the town in cells, from the data (they move when the town moves). */
export function townSoundMap(): TownSoundMap {
  const f = fountainRect();
  const anvil = getStall('square_anvil');
  const wheel = TOWN.canal?.wheel;
  const door = squareTavernDoorRect();
  return {
    zones: {
      fountain: f ? [{ x: f.c + f.w / 2, y: f.r + f.h / 2 }] : [],
      anvil: anvil ? [{ x: anvil.cell.c + ANVIL.x, y: anvil.cell.r + ANVIL.z }] : [],
      canal: waterRuns().flatMap((w) => Array.from({ length: w.n }, (_, i) => ({ x: w.c + i + 0.5, y: w.r + 0.5 }))),
      mill: wheel ? [{ x: wheel.col + 0.5, y: wheel.row + 0.5 }] : [],
      tavern: [{ x: (door.x + door.w / 2) / BUILD_CELL, y: (door.y + door.h / 2) / BUILD_CELL }],
    },
    plaza: { x: TOWN.plaza.col, y: TOWN.plaza.row },
  };
}

function surfaceUnder(p: Point) {
  const c = Math.floor(p.x / BUILD_CELL);
  const r = Math.floor(p.y / BUILD_CELL);
  const bridge = TOWN.canal?.bridges.find((b) => c >= b.c && c < b.c + b.w && r >= b.r && r < b.r + b.h);
  return townSurface(townGround(c, r), bridge?.kind ?? null);
}

export function addTownSound(place: Place3d, h: { pos(): Point; panelOpen(): boolean }): void {
  const map = townSoundMap();
  const { update, leave } = place;
  place.update = (dt, t, yaw) => {
    update.call(place, dt, t, yaw);
    const p = h.pos();
    audio3d.town(map, p.x / BUILD_CELL, p.y / BUILD_CELL, surfaceUnder(p), h.panelOpen(), dt);
  };
  place.leave = () => {
    audio3d.townStop();
    leave?.call(place);
  };
}
