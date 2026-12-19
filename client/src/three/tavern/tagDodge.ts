// TAVERN 19 DEC C (tester 19 Dec D, 412-24-hob: Hob Wicket's 'Empty! More ale for me.' tag touched the pour gauge): a regular's name tag
// keeps clear of the pour gauge. Pure: the tag slides sideways by the smallest step that clears every rect to avoid and stays on screen;
// when no step works it hides (null). No DOM here; rects are CSS px in one frame of reference.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The gap kept between a name tag and the pour gauge (CSS px). */
export const TAG_DODGE_GAP_PX = 6;

const hits = (a: Box, b: Box, gap: number): boolean =>
  a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;

/** The sideways shift (CSS px) that keeps `tag` clear of every rect in `avoid` and inside [edge, layerW - edge]; 0 = no shift needed,
 *  null = no shift works (hide the tag). Ties go to the smaller shift, then to the left. */
export function tagDodgeX(tag: Box, avoid: readonly Box[], layerW: number, edge = 4, gap = TAG_DODGE_GAP_PX): number | null {
  const near = avoid.filter((a) => a.right > a.left && a.bottom > a.top);
  if (!near.some((a) => hits(tag, a, gap))) return 0;
  const tries: number[] = [];
  for (const a of near) tries.push(a.left - gap - tag.right, a.right + gap - tag.left);
  tries.sort((p, q) => Math.abs(p) - Math.abs(q) || p - q);
  for (const dx of tries) {
    const moved = { ...tag, left: tag.left + dx, right: tag.right + dx };
    if (moved.left < edge || moved.right > layerW - edge) continue;
    if (!near.some((a) => hits(moved, a, gap))) return dx;
  }
  return null;
}
