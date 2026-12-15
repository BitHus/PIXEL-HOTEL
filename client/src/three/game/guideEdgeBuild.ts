// P8 (ROADMAP): in build mode the guide's OFF-SCREEN edge arrow is clamped to the screen edge, where the Pieces chip and the build
// buttons sit, so the hand landed on the Pieces chip. The on-screen 3D mark (hl) still stands on the target; only the edge arrow is
// hidden while building. Pure.
export function edgeArrowSpot<P>(edge: P | null, buildOn: boolean): P | null {
  return buildOn ? null : edge;
}
