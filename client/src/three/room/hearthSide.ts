// Which way the hall's hearth looks (SAVE 92): out of the west wall (+x), or out of the back wall of the big tavern (+z). One place, so the
// ring, the log, the walk, the first view and the flames all turn with it.
export interface HearthAt {
  /** The middle of its mouth on the wall line (units). */
  x: number;
  z: number;
  /** It stands in the back wall. */
  back?: boolean;
}

/** A floor point by the hearth: `into` the room from its wall, `along` the wall from the middle of the mouth. */
export function nearHearth(at: HearthAt, into: number, along = 0): { x: number; z: number } {
  return at.back ? { x: at.x + along, z: at.z + into } : { x: at.x + into, z: at.z + along };
}
