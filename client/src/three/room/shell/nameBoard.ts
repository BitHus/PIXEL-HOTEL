// TAVERN 22 DEC (owner: "not personal yet, I want it cosy"): a carved board over the hall hearth's mantel with the tavern's own name
// ("Ada's Tavern", made from the display name; nobody is asked for one). Light letters on a dark board, two triangles a stroke, inside the shell's YieldBatch: no
// texture and NO new draw call; the board folds away with the west wall and behind a wall piece the player hangs there. Look only.
import * as THREE from 'three';
import { slab, wallFrame, type YieldBatch } from './shellKit.ts';

/** Letters 7 pixels high, rows from the top (capitals, like a carved sign). */
const LETTERS: Record<string, string> = {
  'A': '01110 10001 10001 11111 10001 10001 10001',
  'B': '11110 10001 10001 11110 10001 10001 11110',
  'C': '01110 10001 10000 10000 10000 10001 01110',
  'D': '11110 10001 10001 10001 10001 10001 11110',
  'E': '11111 10000 10000 11110 10000 10000 11111',
  'F': '11111 10000 10000 11110 10000 10000 10000',
  'G': '01110 10001 10000 10111 10001 10001 01110',
  'H': '10001 10001 10001 11111 10001 10001 10001',
  'I': '111 010 010 010 010 010 111',
  'J': '00111 00010 00010 00010 00010 10010 01100',
  'K': '10001 10010 10100 11000 10100 10010 10001',
  'L': '10000 10000 10000 10000 10000 10000 11111',
  'M': '10001 11011 10101 10101 10001 10001 10001',
  'N': '10001 11001 10101 10011 10001 10001 10001',
  'O': '01110 10001 10001 10001 10001 10001 01110',
  'P': '11110 10001 10001 11110 10000 10000 10000',
  'Q': '01110 10001 10001 10001 10101 10010 01101',
  'R': '11110 10001 10001 11110 10100 10010 10001',
  'S': '01111 10000 10000 01110 00001 00001 11110',
  'T': '11111 00100 00100 00100 00100 00100 00100',
  'U': '10001 10001 10001 10001 10001 10001 01110',
  'V': '10001 10001 10001 10001 10001 01010 00100',
  'W': '10001 10001 10001 10101 10101 11011 10001',
  'X': '10001 10001 01010 00100 01010 10001 10001',
  'Y': '10001 10001 01010 00100 00100 00100 00100',
  'Z': '11111 00001 00010 00100 01000 10000 11111',
  '0': '01110 10001 10011 10101 11001 10001 01110',
  '1': '010 110 010 010 010 010 111',
  '2': '01110 10001 00001 00110 01000 10000 11111',
  '3': '11110 00001 00001 01110 00001 00001 11110',
  '4': '00010 00110 01010 10010 11111 00010 00010',
  '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '01110 10000 10000 11110 10001 10001 01110',
  '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00001 01110',
  "'": '1 1 0 0 0 0 0',
  '-': '000 000 000 111 000 000 000',
  ' ': '00 00 00 00 00 00 00',
};

let name = '';
/** The name of the player's own tavern, set once before the first room is built (main.ts): it never changes while playing. */
export function setTavernName(text: string): void {
  name = text;
}

const W = 1.36;
const H = 0.28;
/** 29 Dec: on the chimney breast of the owner's hearth, whose stones stand this far out. */
const OUT = 0.11;

/** The text as horizontal runs of pixels [x, y from the top, length], and its width in pixels (pure). */
export function letterRuns(text: string): { runs: [number, number, number][]; width: number } {
  const plain = text.normalize('NFD').replace(/[\u0300-\u036f\u2019]/g, (c) => (c === '\u2019' ? "'" : '')).toUpperCase();
  const runs: [number, number, number][] = [];
  let x = 0;
  for (const ch of plain) {
    const rows = LETTERS[ch]?.split(' ');
    if (ch === ' ' || !rows) {
      x += 3;
      continue;
    }
    rows.forEach((row, y) => {
      for (const m of row.matchAll(/1+/g)) runs.push([x + m.index, y, m[0].length]);
    });
    x += rows[0]!.length + 1;
  }
  return { runs, width: Math.max(0, x - 1) };
}

/** Hangs the board on the west wall above the mantel at z. Nothing without a name. */
export function buildNameBoard(west: THREE.Group, z: number, yields: YieldBatch): void {
  if (!name) return;
  const { runs, width } = letterRuns(name);
  if (!width) return;
  const g = wallFrame(yields.chunk(west, 'west'), -1, 0, 0, z);
  const y0 = 1.54; // standing on the mantel
  slab(g, W, H, 0.05, 'oak', 0, y0, OUT + 0.1);
  slab(g, W - 0.08, H - 0.08, 0.02, 'ink', 0, y0 + 0.04, OUT + 0.13);
  for (const s of [-1, 1]) slab(g, 0.05, 0.05, 0.02, 'gold', s * (W / 2 - 0.02), y0 + H / 2 - 0.025, OUT + 0.13);
  // As large as fits: the letters keep their shape (one pixel size both ways).
  const px = Math.min((W - 0.2) / width, 0.034);
  const mid = y0 + H / 2;
  const face = new THREE.PlaneGeometry(1, 1);
  for (const [x, y, len] of runs) {
    const m = slab(g, 1, 1, 0.01, 'butter', 0, 0, 0);
    m.geometry = face; // two triangles a run, not a box
    m.scale.set(len * px, px, 1);
    m.position.set((x + len / 2 - width / 2) * px, mid + (3 - y) * px, OUT + 0.146);
  }
}
