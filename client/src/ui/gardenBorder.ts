// BV1. A free-standing, single-layer border. Each edge cell costs one block,
// including corners. The inside cells stay open and no existing stack is assumed.
export const BED_SIZES = [[3, 4], [4, 5], [5, 6]] as const;

export function gardenBlock(id: string): id is 'cobblestone' | 'hedge_block' {
  return id === 'cobblestone' || id === 'hedge_block';
}

export const PATH_EDGES = ['none', 'bottom', 'left', 'top', 'right'] as const;

export function gardenBorder([width, height]: typeof BED_SIZES[number], have: number, path: typeof PATH_EDGES[number] = 'none') {
  // Leave one non-corner edge cell clear. Even sides use the right or lower middle cell.
  const middleX = Math.floor(width / 2);
  const middleY = Math.floor(height / 2);
  const gap = {
    none: -1,
    bottom: (height - 1) * width + middleX,
    top: middleX,
    left: middleY * width,
    right: middleY * width + width - 1,
  }[path];
  let needed = 0;
  const cells = Array.from({ length: width * height }, (_, i) => {
    if (i === gap) return 'path';
    const x = i % width;
    const y = Math.floor(i / width);
    if (x > 0 && x < width - 1 && y > 0 && y < height - 1) return 'inside';
    return ++needed <= have ? 'owned' : 'missing';
  });
  return { width, height, cells, needed, inside: (width - 2) * (height - 2), short: Math.max(0, needed - have) };
}
