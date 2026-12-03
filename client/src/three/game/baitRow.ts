// Bait chip row geometry (pure): chips are one horizontally scrolling row, at most BAIT_VISIBLE fit the free width, the rest scroll.
export const BAIT_VISIBLE = 3;
export const BAIT_GAP = 6;
export const BAIT_MIN_W = 44;
export const BAIT_MAX_W = 150;

/** One chip's width (px) so that BAIT_VISIBLE chips fill `rowWidth` (gaps counted), clamped to touch size .. BAIT_MAX_W. */
export function baitChipWidth(rowWidth: number): number {
  const w = Math.floor((rowWidth - BAIT_GAP * (BAIT_VISIBLE - 1)) / BAIT_VISIBLE);
  return Math.max(BAIT_MIN_W, Math.min(BAIT_MAX_W, w));
}
