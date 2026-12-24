// The tavern's hanging sign (sheet: Bladen/sign.png, top row): the plank open and closed, the bell lit and dim, one chain link.
// Drawn on a small grid; the CSS (core/hangSign3d.css) shows one grid pixel as 2 px. node art-src/ui-painted/sign.mjs
import sharp from 'sharp';
const OUT = new URL('../../client/src/assets/ui/painted/', import.meta.url);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function grid(w, h) {
  const d = Buffer.alloc(w * h * 4);
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; if (!c) return void d.fill(0, i, i + 4); d.set([...hex(c), 255], i); };
  const rect = (x, y, rw, rh, c) => { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) put(i, j, c); };
  const save = (name) => sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(new URL(name, OUT).pathname.replace(/^\/([A-Z]:)/, '$1'));
  return { put, rect, save };
}
/** The plank, 42 x 14: clipped corners, a worn thumb notch, an iron strap with two rivets at each end. */
async function plank(name, c) {
  const g = grid(42, 14);
  g.rect(0, 0, 42, 14, c.line);
  g.rect(1, 1, 40, 12, c.face);
  g.rect(1, 1, 40, 1, c.lit);
  g.rect(1, 2, 40, 1, c.mid);
  g.rect(1, 11, 40, 2, c.deep);
  // Short cuts along the grain, clear of the letters.
  for (const [x, y, n, k] of [[10, 2, 6, 'deep'], [26, 2, 5, 'lit'], [12, 11, 4, 'mid'], [24, 11, 7, 'line'], [9, 5, 2, 'deep'], [31, 8, 2, 'deep']]) g.rect(x, y, n, 1, c[k]);
  // The notch in the top edge, worn light.
  g.rect(19, 0, 4, 1, null); g.rect(19, 1, 4, 1, c.line); g.rect(18, 1, 1, 1, c.line); g.rect(23, 1, 1, 1, c.line); g.rect(19, 2, 4, 1, c.lit);
  for (const x of [3, 35]) {
    g.rect(x, 0, 4, 14, c.line);
    g.rect(x + 1, 1, 2, 12, c.iron);
    g.rect(x + 1, 1, 1, 12, c.ironLit);
    for (const y of [3, 10]) { g.put(x + 1, y, c.rivet); g.put(x + 2, y, c.rivet); g.put(x + 2, y + 1, c.line); }
  }
  for (const x of [0, 41]) for (const y of [0, 13]) g.put(x, y, null);
  for (const [x, y] of [[1, 0], [0, 1], [40, 0], [41, 1], [1, 13], [0, 12], [40, 13], [41, 12]]) g.put(x, y, null);
  for (const [x, y] of [[1, 1], [40, 1], [1, 12], [40, 12]]) g.put(x, y, c.line);
  await g.save(name);
}
await plank('sign_open.png', { line: '#2a120c', deep: '#8a4a26', face: '#b8662f', mid: '#cf7f3a', lit: '#eda35a', iron: '#3a3a44', ironLit: '#5d5e6a', rivet: '#c0cbdc' });
await plank('sign_closed.png', { line: '#181425', deep: '#33335a', face: '#454872', mid: '#525785', lit: '#6b719c', iron: '#2b2b35', ironLit: '#474857', rivet: '#8b9bb4' });
/** The bell with its bracket, 13 x 11 (turns about the top middle). */
const BELL = ['....#iii#....', '....##o##....', '...#wwggd#...', '..#wwgggdd#..', '..#wwgggdd#..', '..#wwgggdd#..', '..#wggggdd#..', '.#wwggggddd#.', '#wwwggggdddd#', '#############', '.....#kk#....'];
async function bell(name, c) {
  const g = grid(13, 11);
  BELL.forEach((row, y) => [...row].forEach((k, x) => c[k] && g.put(x, y, c[k])));
  await g.save(name);
}
await bell('sign_bell.png', { '#': '#2a120c', i: '#8b9bb4', o: '#fee761', w: '#ffe9a0', g: '#f0b02e', d: '#b9701c', k: '#feae34' });
await bell('sign_bell_off.png', { '#': '#181425', i: '#5a6988', o: '#8b8797', w: '#b3a9ae', g: '#8b7f8a', d: '#5f5668', k: '#77707e' });
/** One chain link, 3 x 4, repeated upwards. */
const link = grid(3, 4);
['###', '#s#', '#d#', '.s.'].forEach((r, y) => [...r].forEach((k, x) => link.put(x, y, { '#': '#181425', s: '#c0cbdc', d: '#5a6988' }[k] ?? null)));
await link.save('sign_chain.png');
