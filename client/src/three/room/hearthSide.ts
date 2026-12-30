// Which way the hall's hearth looks (SAVE 92): out of the west wall (+x), or out of the back wall of the big tavern (+z). One place, so the
// ring, the log, the walk, the first view and the flames all turn with it.
export interface HearthAt {
  /** The middle of its mouth on the wall line (units). */
  x: number;
  z: number;
  /** It stands in the back wall. */
  back?: boolean;
  /** How far its chimney breast stands out of the wall (units): everything before the fire counts from there. */
  out?: number;
}

/** A floor point by the hearth: `into` the room from its wall, `along` the wall from the middle of the mouth. */
export function nearHearth(at: HearthAt, into: number, along = 0): { x: number; z: number } {
  const d = into + (at.out ?? 0);
  return at.back ? { x: at.x + along, z: at.z + d } : { x: at.x + d, z: at.z + along };
}
