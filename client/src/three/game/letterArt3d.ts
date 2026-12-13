// UPDATE LETTER ART: tiny original pixel pictures drawn by code on canvases (no image files): the wax seals,
// the doodles and the bundle of past letters. Maps are rows of characters; '.' is clear. Nearest-neighbour (CSS image-rendering: pixelated).

type Pal = Record<string, string>;

export function pix(rows: readonly string[], pal: Pal, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const w = rows[0]?.length ?? 1;
  c.width = w * scale;
  c.height = rows.length * scale;
  c.className = 'letter-pix';
  const g = c.getContext('2d');
  if (!g) return c;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x] ?? '.'];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  return c;
}

// MB-3 (13 Dec): Quill and the waiting letter are baked charms now (fx/mailCharms3d.ts, assets/ui/icons/mail_*.png); the pixel pigeon is gone.

const GLYPHS: Record<string, readonly string[]> = {
  mug: ['.#.#.#..', '#######.', '#####.##', '#####.#.', '#####.#.', '#####.##', '#####...', '.####...'],
  leaf: ['......##', '....####', '..######', '.#######', '.#####..', '##.##...', '#..#....', '#.......'],
  star: ['...##...', '...##...', '########', '.######.', '..####..', '..####..', '.##..##.', '.#....#.'],
  anvil: ['#######.', '########', '.######.', '..####..', '..####..', '.######.', '########', '........'],
};

const SEAL_COLOR: Record<string, readonly [string, string, string]> = {
  ale: ['#b86f50', '#e43b44', '#feae34'],
  leaf: ['#3e8948', '#265c42', '#63c74d'],
  star: ['#e8b82d', '#b86f50', '#fee761'],
  anvil: ['#5a6988', '#3a4466', '#c0cbdc'],
};
const SEAL_BLOB = ['..oooooo..', '.oBBBBBBo.', 'oBBBBBBBBo', 'oBBBBBBBBo', 'oBBBBBBBBo', 'oBBBBBBBBo', 'oBBBBBBBBo', 'oBBBBBBBBo', '.oBBBBBBo.', '..oooooo..'];

/** The wax seal of a letter: a blob in the seal's colour with the glyph pressed in (scale 4 = 40 px). */
export function sealArt(kind: string, scale = 4): HTMLCanvasElement {
  const [wax, dark, lit] = SEAL_COLOR[kind] ?? SEAL_COLOR.ale!;
  const c = pix(SEAL_BLOB, { o: dark, B: wax }, scale);
  const g = c.getContext('2d');
  const glyph = GLYPHS[kind === 'ale' ? 'mug' : kind] ?? GLYPHS.mug!;
  if (g) {
    g.fillStyle = lit;
    // the 8 x 8 glyph sits in the middle of the 10 x 10 blob (1 cell border), pressed in a little darker first
    g.globalAlpha = 0.9;
    glyph.forEach((row, y) => {
      for (let x = 0; x < 8; x++) if (row[x] === '#') g.fillRect((x + 1) * scale, (y + 1) * scale, scale, scale);
    });
  }
  return c;
}

/** The doodle Mabel draws at the bottom of the letter (ink brown, 8 x 8 at scale 4). */
export function doodleArt(kind: string, scale = 4): HTMLCanvasElement {
  return pix(GLYPHS[kind] ?? GLYPHS.mug!, { '#': '#5a3a22' }, scale);
}

/** A little bundle of letters tied with string: for the 'Past letters' button. */
export function bundleArt(scale = 3): HTMLCanvasElement {
  const rows = [
    '..kkkkkkkkkk..',
    '.kwwwwwwwwwwk.',
    'kwwwwwwwwwwwwk',
    'kwwskwwwwwwwwk',
    'kwwwwwwwwwwwwk',
    'kssssssssssssk',
    'kwwwwwwwwwwwwk',
    'kwwwwwwwwwwwwk',
    '.kkkkkkkkkkkk.',
  ];
  return pix(rows, { k: '#5a3a22', w: '#ead4aa', s: '#b86f50' }, scale);
}
