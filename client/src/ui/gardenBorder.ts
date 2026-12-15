// BV1. A free-standing, single-layer border. Each edge cell costs one block,
// including corners. The inside cells stay open and no existing stack is assumed.
export const BED_SIZES = [[3, 4], [4, 5], [5, 6]] as const;

export function gardenBlock(id: string): id is 'cobblestone' | 'hedge_block' {
  return id === 'cobblestone' || id === 'hedge_block';
}

export function gardenBorder([width, height]: typeof BED_SIZES[number], have: number) {
  let needed = 0;
  const cells = Array.from({ length: width * height }, (_, i) => {
    const x = i % width;
    const y = Math.floor(i / width);
    if (x > 0 && x < width - 1 && y > 0 && y < height - 1) return 'inside';
    return ++needed <= have ? 'owned' : 'missing';
  });
  return { width, height, cells, needed, inside: cells.length - needed, short: Math.max(0, needed - have) };
}
