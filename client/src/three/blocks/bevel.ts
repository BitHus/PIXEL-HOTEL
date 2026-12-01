// DIRECTIONAL BLOCK BEVEL (STYLE-GUIDE-FIVE R7): 1 texel, top row + left column lighter, bottom row + right column darker (light from the top-left).
// Pure: which edge a texel belongs to. blockTextures.ts paints it.
export type BevelEdge = 'light' | 'dark' | null;

/** The bevel of texel (x, y) on a size x size face. The dark bottom row and right column win in the two shared corners (top-right, bottom-left). */
export function bevelEdge(x: number, y: number, size: number): BevelEdge {
  const last = size - 1;
  if (y === last || x === last) return 'dark';
  if (y === 0 || x === 0) return 'light';
  return null;
}
