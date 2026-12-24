// L2c THE CARNIVAL GROUNDS, the ground and everything that stands still (owner L14): a small fair field beside the town in the castle
// square's baked style. Original code-built art, palette colours only: striped game tents with a counter, a keeper and a prop that says
// which game it is, the round prize tent, a paling fence with ONE gate (shut while the fair is closed, swung open while it is open), the
// gate arch with its name board and the hour sign, bunting between the tents and two strings of lanterns over the middle path.
// Everything static is BAKED into one vertex-coloured mesh + one glow mesh (square/squareBake.ts); the grass is one plane (the floor the
// taps hit); the two boards with words are one small texture plane each. Budget: carnivalTris.test.ts (25k triangles, 30 draw calls).
// The layout is data (shared/data/carnival.json through shared carnivalGrounds.ts). No rules here: `open` and the sign words are handed in.
import * as THREE from 'three';
import { CARNIVAL, CARNIVAL_BOOTHS, carnivalPathCell, type CarnivalBooth, type CarnivalGameId, type PaletteName, type Room } from '@pixel-hotel/shared';
import { grassField, paintField } from '../fx/surfaceTiles.ts';
import { box, cyl, hex, mat, U } from '../kit.ts';
import { forest, hash2, islandAround, ringSpots, tuftMesh } from '../outdoors/outdoorKit.ts';
import { bake, bakedGlow, bakedSolid, freeTemplate } from '../square/squareBake.ts';
import type { World } from '../world.ts';

/** What the gate shows on this visit (set by carnival3d.ts before the room is shown; the world is rebuilt when it changes). */
export interface CarnivalLook {
  open: boolean;
  /** 'Open' or 'Opens at 18:00'. */
  sign: string;
}
let look: CarnivalLook = { open: false, sign: 'Closed' };
export function setCarnivalLook(next: CarnivalLook): void {
  look = { ...next };
}
export const carnivalLook = (): CarnivalLook => look;

const FLAGS: readonly PaletteName[] = ['red', 'gold', 'sky', 'lime', 'orchid', 'cream'];
const BOOTH_W = 3;
const BOOTH_D = 2;
const POST_H = 1.9;

/** Grass with trodden paths (16 texels a cell): the shared tile painter (24 DEC; it was grass and straw flecks on every cell). */
function groundTexture(cols: number, rows: number): THREE.CanvasTexture {
  const px = 16;
  const canvas = document.createElement('canvas');
  canvas.width = cols * px;
  canvas.height = rows * px;
  const g = canvas.getContext('2d')!;
  const grass = grassField(128, 128, 20, 8);
  for (let y = 0; y < canvas.height; y += 128) for (let x = 0; x < canvas.width; x += 128) paintField(g, grass, { body: '#46914c', shade: hex('forest'), lit: hex('lime'), gap: hex('forest'), accent: '#4f9c4d' }, x, y);
  const path = (c: number, r: number): boolean => carnivalPathCell(c, r);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!path(c, r)) continue;
      const [x0, y0] = [c * px, r * px];
      g.fillStyle = '#ad8a72';
      g.fillRect(x0, y0, px, px);
      if (hash2(c, r, 21) > 0.55) {
        // A worn hollow, now and then.
        g.fillStyle = '#a28069';
        g.fillRect(x0 + 2, y0 + 5, 11, 5);
        g.fillRect(x0 + 4, y0 + 4, 7, 7);
      }
      // A ragged grassy edge where the path stops.
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (path(c + dc, r + dr)) continue;
        for (let k = 0; k < px; k += 2) {
          const d = 1 + Math.floor(hash2(c * 16 + k, r * 4 + dc + dr * 2, 22) * 3);
          g.fillStyle = '#46914c';
          g.fillRect(dc > 0 ? x0 + px - d : dc < 0 ? x0 : x0 + k, dr > 0 ? y0 + px - d : dr < 0 ? y0 : y0 + k, dc ? d : 2, dr ? d : 2);
          g.fillStyle = '#86695a';
          g.fillRect(dc > 0 ? x0 + px - d - 1 : dc < 0 ? x0 + d : x0 + k, dr > 0 ? y0 + px - d - 1 : dr < 0 ? y0 + d : y0 + k, dc ? 1 : 2, dr ? 1 : 2);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter; // far cells crawled without mip levels
  tex.anisotropy = 4;
  return tex;
}

/** A board with words: one small texture on one plane (the hotel sign's pattern). */
function wordBoard(text: string, w: number, h: number, back: PaletteName, ink: PaletteName): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.max(16, Math.round((256 * h) / w));
  const g = c.getContext('2d')!;
  g.fillStyle = hex('walnut');
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = hex(back);
  g.fillRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = 'rgba(255,240,200,0.18)';
  g.fillRect(4, 4, c.width - 8, 3);
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  let size = Math.round(c.height * 0.52);
  g.font = `bold ${size}px ${font}`;
  // Long words shrink to fit the board.
  const wide = g.measureText(text).width;
  if (wide > c.width - 24) {
    size = Math.max(10, Math.floor((size * (c.width - 24)) / wide));
    g.font = `bold ${size}px ${font}`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = hex('outline');
  g.fillText(text, c.width / 2 + 1, c.height / 2 + 3);
  g.fillStyle = hex(ink);
  g.fillText(text, c.width / 2, c.height / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  m.userData.ownTexture = true; // roomView frees it with the world
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

/** A line of small pennants from (x0, y0, z0) to (x1, y1, z1), sagging a little in the middle. */
function bunting(t: THREE.Object3D, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, salt: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 0.45));
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const sag = Math.sin(k * Math.PI) * 0.22;
    const tone = FLAGS[(i + salt) % FLAGS.length]!;
    box(t, alongX ? 0.2 : 0.03, 0.24, alongX ? 0.03 : 0.2, tone, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - sag - 0.24, z0 + (z1 - z0) * k, 0);
  }
}

/** A string of small glowing lanterns between two points (warm glass, baked into the glow mesh). */
function lanternString(t: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, y: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 1.1));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const sag = Math.sin(k * Math.PI) * 0.3;
    const x = x0 + (x1 - x0) * k;
    const z = z0 + (z1 - z0) * k;
    box(t, 0.12, 0.05, 0.12, 'outline', x, y - sag + 0.16, z, 0);
    box(t, 0.14, 0.16, 0.14, mat(i % 2 ? 'gold' : 'orange', 1.5), x, y - sag, z, 0);
  }
}

/** A tall pole with a little flag (the lantern strings hang between them). */
function pole(t: THREE.Object3D, x: number, z: number, h: number, flag: PaletteName): void {
  cyl(t, 0.05, 0.07, h, 'walnut', x, 0, z, 6);
  box(t, 0.34, 0.2, 0.03, flag, x + 0.2, h - 0.24, z, 0);
}

/** A simple blocky keeper behind a counter: legs hidden by the counter, a tunic, a head, a cap. Baked, still. */
function keeper(t: THREE.Object3D, x: number, z: number, tunic: PaletteName, cap: PaletteName): void {
  box(t, 0.42, 0.62, 0.26, tunic, x, 0.62, z, 0.03);
  box(t, 0.12, 0.44, 0.14, tunic, x - 0.28, 0.76, z, 0.02);
  box(t, 0.12, 0.44, 0.14, tunic, x + 0.28, 0.76, z, 0.02);
  box(t, 0.34, 0.32, 0.3, 'skin', x, 1.24, z, 0.04);
  box(t, 0.38, 0.1, 0.34, cap, x, 1.54, z, 0.02);
  box(t, 0.2, 0.1, 0.2, cap, x, 1.64, z, 0.02);
}

/** The prop on a booth's counter and back wall: it says which game this is without a word. */
function gameProp(t: THREE.Object3D, game: CarnivalGameId, x: number, z: number): void {
  const top = 0.92;
  if (game === 'darts') {
    // A round board on the back cloth: three rings and a red middle.
    const g = new THREE.Group();
    cyl(g, 0.52, 0.52, 0.06, 'outline', 0, 0, 0, 12);
    cyl(g, 0.46, 0.46, 0.07, 'cream', 0, 0, 0, 12);
    cyl(g, 0.3, 0.3, 0.08, 'navy', 0, 0, 0, 10);
    cyl(g, 0.12, 0.12, 0.09, 'red', 0, 0, 0, 8);
    g.rotation.x = Math.PI / 2;
    g.position.set(x + 1.5, 1.35, z + 0.36);
    t.add(g);
    for (const dx of [0.5, 0.75, 1.0]) box(t, 0.05, 0.05, 0.3, 'gold', x + dx, top, z + 1.5, 0);
  } else if (game === 'mug_tower') {
    // A small stack of mugs, three, two, one.
    const rows = [[0, 1, 2], [0.5, 1.5], [1]] as const;
    rows.forEach((row, lv) => row.forEach((k) => cyl(t, 0.11, 0.1, 0.2, lv % 2 ? 'oak' : 'tan', x + 1.05 + k * 0.26, top + lv * 0.2, z + 1.5, 6)));
  } else if (game === 'bowling') {
    // Six pins in a triangle and a small barrel.
    [[0, 0], [0.2, 0], [0.4, 0], [0.1, -0.16], [0.3, -0.16], [0.2, -0.32]].forEach(([dx, dz]) => {
      cyl(t, 0.04, 0.07, 0.3, 'white', x + 1.9 + dx!, top, z + 1.56 + dz!, 6);
      box(t, 0.1, 0.04, 0.1, 'red', x + 1.9 + dx!, top + 0.2, z + 1.56 + dz!, 0);
    });
    const barrel = cyl(t, 0.17, 0.17, 0.36, 'oak', 0, 0, 0, 8);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x + 0.8, top + 0.17, z + 1.5);
  } else if (game === 'bard_beat') {
    // A lute leaning on the counter and three notes on the back cloth.
    cyl(t, 0.2, 0.2, 0.1, 'oak', x + 0.8, top, z + 1.5, 8);
    box(t, 0.07, 0.07, 0.6, 'walnut', x + 0.8, top + 0.02, z + 1.22, 0);
    box(t, 0.14, 0.08, 0.1, 'walnut', x + 0.8, top + 0.02, z + 0.9, 0);
    [[1.2, 1.25, 'butter'], [1.6, 1.5, 'sky'], [2.0, 1.3, 'rose']].forEach(([dx, y, c]) => {
      box(t, 0.16, 0.12, 0.04, c as PaletteName, x + (dx as number), y as number, z + 0.36, 0);
      box(t, 0.04, 0.3, 0.04, c as PaletteName, x + (dx as number) + 0.07, (y as number) + 0.1, z + 0.36, 0);
    });
  } else {
    // The claw: a small glass case with a hook over a pile.
    box(t, 0.9, 0.08, 0.6, 'walnut', x + 1.5, top, z + 1.5, 0);
    for (const [dx, dz] of [[-0.42, -0.27], [0.42, -0.27], [-0.42, 0.27], [0.42, 0.27]]) box(t, 0.05, 0.6, 0.05, 'steel', x + 1.5 + dx!, top + 0.08, z + 1.5 + dz!, 0);
    box(t, 0.94, 0.06, 0.64, 'steel', x + 1.5, top + 0.68, z + 1.5, 0);
    box(t, 0.04, 0.24, 0.04, 'silver', x + 1.5, top + 0.44, z + 1.5, 0);
    box(t, 0.18, 0.05, 0.05, 'silver', x + 1.5, top + 0.4, z + 1.5, 0);
    [['rose', -0.2], ['sky', 0.02], ['gold', 0.22]].forEach(([c, dx]) => box(t, 0.16, 0.14, 0.16, c as PaletteName, x + 1.5 + (dx as number), top + 0.08, z + 1.5, 0.03));
  }
}

/** A striped game tent on a 3 x 2 cell footprint (x, z = its top-left corner): posts, a pitched striped roof, a scalloped valance, a back
 * cloth, a counter with its keeper and prop, two lanterns. `covered` = still setting up: a plain grey sheet over the counter, no keeper. */
function tent(t: THREE.Object3D, b: CarnivalBooth, x: number, z: number): void {
  const [a, c] = b.tent;
  for (const px of [0.12, BOOTH_W - 0.12]) {
    box(t, 0.14, POST_H, 0.14, 'walnut', x + px, 0, z + 0.14, 0);
    box(t, 0.14, POST_H - 0.25, 0.14, 'walnut', x + px, 0, z + BOOTH_D - 0.2, 0);
  }
  // The roof: six stripes, each a back slope and a front slope meeting at the ridge.
  const stripes = 6;
  const sw = BOOTH_W / stripes;
  for (let i = 0; i < stripes; i++) {
    const tone = i % 2 ? c : a;
    for (const front of [false, true]) {
      const slope = box(t, sw + 0.02, 0.05, 1.22, tone, 0, 0, 0, 0);
      slope.position.set(x + sw * (i + 0.5), POST_H + 0.26, z + (front ? 1.52 : 0.52));
      slope.rotation.x = front ? 0.42 : -0.42;
    }
    // The valance: a short scallop under the front edge.
    box(t, sw - 0.04, i % 2 ? 0.2 : 0.26, 0.04, tone, x + sw * (i + 0.5), POST_H - 0.3 - (i % 2 ? 0 : 0.06), z + BOOTH_D + 0.02, 0);
  }
  box(t, BOOTH_W + 0.1, 0.07, 0.1, 'walnut', x + BOOTH_W / 2, POST_H + 0.47, z + 1.02, 0);
  // Back cloth and two side cloths.
  box(t, BOOTH_W - 0.2, POST_H - 0.1, 0.05, c, x + BOOTH_W / 2, 0, z + 0.3, 0);
  for (const px of [0.12, BOOTH_W - 0.12]) box(t, 0.05, 1.0, 1.3, a, x + px, 0, z + 0.95, 0);
  // The counter: a plank top on a cloth-fronted base.
  box(t, BOOTH_W - 0.3, 0.84, 0.5, a, x + BOOTH_W / 2, 0, z + 1.55, 0.02);
  box(t, BOOTH_W - 0.2, 0.08, 0.62, 'oak', x + BOOTH_W / 2, 0.84, z + 1.55, 0);
  for (const px of [0.18, BOOTH_W - 0.18]) {
    box(t, 0.14, 0.05, 0.14, 'outline', x + px, POST_H - 0.5, z + BOOTH_D - 0.05, 0);
    box(t, 0.16, 0.2, 0.16, mat('gold', 1.5), x + px, POST_H - 0.72, z + BOOTH_D - 0.05, 0);
  }
  if (!b.open) {
    box(t, BOOTH_W - 0.24, 0.5, 0.7, 'silver', x + BOOTH_W / 2, 0.9, z + 1.55, 0.03);
    return;
  }
  keeper(t, x + (b.game === 'darts' ? 0.6 : 1.5), z + 0.9, a === 'cream' ? 'navy' : 'cream', a);
  gameProp(t, b.game, x, z);
}

/** The prize tent on a 4 x 2 footprint: a round big top with striped panels, a pennant, a counter stacked with wrapped parcels. */
function prizeTent(t: THREE.Object3D, x: number, z: number): void {
  const [a, c] = CARNIVAL.prizeBooth.tent;
  const cx = x + 2;
  const cz = z + 0.95;
  // The drum: eight cloth panels in two colours, open at the front.
  const R = 1.55;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    if (Math.sin(ang) > 0.6) continue; // the two front panels are the opening
    const panel = box(t, 1.24, 1.5, 0.05, i % 2 ? a : c, 0, 0, 0, 0);
    panel.position.set(cx + Math.cos(ang) * R, 0.75, cz + Math.sin(ang) * R * 0.62);
    panel.rotation.y = Math.PI / 2 - ang;
  }
  cyl(t, 0.2, 1.75, 0.95, a, cx, 1.5, cz, 8);
  cyl(t, 0.02, 0.6, 0.5, c, cx, 2.38, cz, 8);
  cyl(t, 0.03, 0.03, 0.6, 'walnut', cx, 2.85, cz, 5);
  box(t, 0.42, 0.22, 0.03, 'crimson', cx + 0.24, 3.2, cz, 0);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    box(t, 0.3, 0.22, 0.04, i % 2 ? c : a, cx + Math.cos(ang) * 1.72, 1.3, cz + Math.sin(ang) * 1.72 * 0.62, 0);
  }
  // The counter with wrapped parcels (the prizes are a surprise: only ribbons show).
  box(t, 3.2, 0.84, 0.5, c, cx, 0, z + 1.6, 0.02);
  box(t, 3.3, 0.08, 0.62, 'oak', cx, 0.84, z + 1.6, 0);
  const parcels: [number, number, PaletteName, PaletteName][] = [[-1.2, 0.3, 'sky', 'cream'], [-0.75, 0.22, 'rose', 'gold'], [0.7, 0.26, 'lime', 'crimson'], [1.15, 0.34, 'orchid', 'butter']];
  for (const [dx, s, wrap, ribbon] of parcels) {
    box(t, s, s, s, wrap, cx + dx, 0.92, z + 1.6, 0.02);
    box(t, s + 0.02, s + 0.02, 0.06, ribbon, cx + dx, 0.92, z + 1.6, 0);
    box(t, 0.06, s + 0.02, s + 0.02, ribbon, cx + dx, 0.92, z + 1.6, 0);
  }
  keeper(t, cx, z + 1.0, 'plum', 'gold');
  for (const dx of [-1.55, 1.55]) {
    box(t, 0.1, 1.5, 0.1, 'walnut', cx + dx, 0, z + 1.9, 0);
    box(t, 0.18, 0.22, 0.18, mat('gold', 1.6), cx + dx, 1.5, z + 1.9, 0);
    box(t, 0.2, 0.05, 0.2, 'outline', cx + dx, 1.72, z + 1.9, 0);
  }
}

/** A paling fence along x = `x` from z0 to z1: posts, two rails, pointed pales in two tones. */
function fence(t: THREE.Object3D, x: number, z0: number, z1: number): void {
  for (const y of [0.3, 0.72]) box(t, 0.06, 0.08, z1 - z0, 'walnut', x, y, (z0 + z1) / 2, 0);
  for (let z = z0 + 0.15, i = 0; z < z1; z += 0.3, i++) box(t, 0.05, i % 2 ? 0.94 : 1.0, 0.2, i % 4 === 0 ? 'crimson' : 'cream', x + 0.05, 0, z, 0);
}

/** The gate: two tall posts, an arch beam with pennants and two lanterns, and two leaves: across the way when shut, swung in when open. */
function gate(t: THREE.Object3D, x: number, z0: number, z1: number, open: boolean): void {
  for (const z of [z0 - 0.12, z1 + 0.12]) {
    box(t, 0.26, 2.7, 0.26, 'walnut', x, 0, z, 0.02);
    box(t, 0.34, 0.1, 0.34, 'gold', x, 2.7, z, 0);
    box(t, 0.16, 0.2, 0.16, mat('orange', 1.6), x - 0.24, 1.9, z, 0);
    box(t, 0.2, 0.05, 0.2, 'outline', x - 0.24, 2.1, z, 0);
  }
  box(t, 0.2, 0.2, z1 - z0 + 0.5, 'crimson', x, 2.42, (z0 + z1) / 2, 0.02);
  for (let i = 0; i < 7; i++) box(t, 0.03, 0.26, 0.2, FLAGS[i % FLAGS.length]!, x - 0.04, 2.14, z0 + 0.2 + i * ((z1 - z0 - 0.4) / 6), 0);
  const half = (z1 - z0) / 2;
  for (const s of [0, 1]) {
    const leaf = new THREE.Group();
    // Built along +z from the hinge; five pales and two rails, striped like the tents.
    for (let i = 0; i < 5; i++) box(leaf, 0.06, 1.25 + (i === 2 ? 0.12 : 0), half / 5 - 0.03, i % 2 ? 'cream' : 'crimson', 0, 0, (i + 0.5) * (half / 5), 0);
    for (const y of [0.3, 0.95]) box(leaf, 0.08, 0.08, half, 'walnut', 0.02, y, half / 2, 0);
    leaf.position.set(x, 0, s === 0 ? z0 : z1);
    // Shut: the leaves meet in the middle. Open: each lies back along the fence line, into the fair.
    leaf.rotation.y = open ? Math.PI / 2 : s === 0 ? 0 : Math.PI;
    t.add(leaf);
  }
}

export function buildCarnivalWorld(room: Room): World {
  const group = new THREE.Group();
  const cols = Math.round(room.w / U);
  const rows = Math.round(room.h / U);
  const w = room.w / U;
  const h = room.h / U;

  // The field: one plane, the floor the taps hit.
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(cols, rows), roughness: 0.95 });
  groundMat.userData.ownTexture = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), groundMat);
  ground.position.set(w / 2, 0, h / 2);
  ground.receiveShadow = true;
  group.add(ground);

  const t = new THREE.Group();
  const gx = CARNIVAL.gate.col + 0.5;
  const gz0 = CARNIVAL.gate.row;
  const gz1 = CARNIVAL.gate.row + 2;
  // The fence with its one gate; a low hedge round the rest of the field.
  for (const f of CARNIVAL.fences) fence(t, f.col + 0.5, f.row, f.row + 6);
  gate(t, gx, gz0, gz1, look.open);
  box(t, w - gx, 0.6, 0.4, 'forest', (gx + w) / 2, 0, -0.2, 0.05);
  box(t, w - gx, 0.6, 0.4, 'forest', (gx + w) / 2, 0, h + 0.2, 0.05);
  box(t, 0.4, 0.6, h + 0.8, 'forest', w + 0.2, 0, h / 2, 0.05);
  // The hour sign: a post beside the gate (its words are the texture plane below).
  const sx = CARNIVAL.sign.col + 0.5;
  const sz = CARNIVAL.sign.row + 0.5;
  box(t, 0.12, 1.5, 0.12, 'walnut', sx, 0, sz, 0);
  box(t, 1.5, 0.62, 0.08, 'walnut', sx, 1.1, sz, 0.02);
  box(t, 0.14, 0.18, 0.14, mat(look.open ? 'lime' : 'gold', 1.4), sx, 1.78, sz, 0);
  // The tents.
  for (const b of CARNIVAL_BOOTHS) tent(t, b, b.col, b.row);
  prizeTent(t, CARNIVAL.prizeBooth.col, CARNIVAL.prizeBooth.row);
  // Bunting: from tent ridge to tent ridge along the north row, and from the gate to the first tent.
  const north = CARNIVAL_BOOTHS.filter((b) => b.row < CARNIVAL.gate.row).sort((p, q) => p.col - q.col);
  for (let i = 0; i + 1 < north.length; i++) bunting(t, north[i]!.col + BOOTH_W, POST_H + 0.3, north[i]!.row + 1, north[i + 1]!.col, POST_H + 0.3, north[i + 1]!.row + 1, i);
  if (north[0]) bunting(t, gx, 2.5, gz0 - 0.1, north[0].col, POST_H + 0.3, north[0].row + 1, 3);
  // Two strings of lanterns over the middle path, hung on poles with a flag.
  const pz = [gz0 - 0.4, gz1 + 0.4] as const;
  const px = [gx + 3.5, gx + 9, w - 1.2];
  pz.forEach((z, k) => {
    lanternString(t, gx, z, px[0]!, z, 2.3);
    for (let i = 0; i < px.length; i++) {
      pole(t, px[i]!, z, 2.6, FLAGS[(i + k * 2) % FLAGS.length]!);
      if (i + 1 < px.length) lanternString(t, px[i]!, z, px[i + 1]!, z, 2.35);
    }
  });
  // A few crates and barrels, and straw bales to sit the eye on.
  for (const [x, z, kind] of [[6.6, 4.6, 0], [21.3, 4.4, 1], [6.7, 12.6, 2], [20.4, 12.2, 0], [12.2, 12.9, 2], [19.2, 9.4, 1]] as const) {
    if (kind === 0) {
      cyl(t, 0.28, 0.25, 0.62, 'oak', x, 0, z, 8);
      cyl(t, 0.3, 0.3, 0.05, 'outline', x, 0.45, z, 8);
    } else if (kind === 1) box(t, 0.56, 0.5, 0.5, 'oak', x, 0, z, 0.02);
    else {
      box(t, 0.9, 0.42, 0.5, 'butter', x, 0, z, 0.04);
      box(t, 0.92, 0.05, 0.06, 'clay', x, 0.2, z + 0.26, 0);
    }
  }

  // The island under the field, the road back to town (west) and the baked template.
  const isle = new THREE.Group();
  const radius = islandAround(isle, w, h, -0.01, 5);
  const ring = isle.children[0]!; // the grass ring keeps its own mesh (it receives the shadows)
  group.add(ring);
  box(isle, radius - w / 2, 0.02, 2.2, 'tan', -(radius - w / 2) / 2, -0.01, CARNIVAL.exit.row + CARNIVAL.exit.h / 2, 0);
  for (const o of isle.children.slice()) if (o !== ring) t.add(o);
  const baked = bake(t);
  freeTemplate(t);
  if (baked.solid) {
    const solid = new THREE.Mesh(baked.solid, bakedSolid);
    solid.name = 'carnival-solid';
    solid.castShadow = true;
    solid.receiveShadow = true;
    group.add(solid);
  }
  if (baked.glow) group.add(Object.assign(new THREE.Mesh(baked.glow, bakedGlow), { name: 'carnival-glow' }));

  // The boards with words: the arch's name and the hour sign.
  const name = wordBoard('Carnival', 1.9, 0.5, 'crimson', 'butter');
  name.rotation.y = -Math.PI / 2;
  name.position.set(gx - 0.12, 2.52, (gz0 + gz1) / 2);
  group.add(name);
  const hours = wordBoard(look.sign, 1.4, 0.52, look.open ? 'forest' : 'night', 'butter');
  hours.position.set(sx, 1.41, sz + 0.05);
  hours.rotation.x = -0.1;
  group.add(hours);

  // Trees and tufts on the ring, never south (the camera looks from there) and never on the road.
  const road = (z: number): boolean => Math.abs(z - (CARNIVAL.exit.row + 1)) < 2;
  const outside = ringSpots(w, h, radius, 26, 91, (x, z) => !(x < 0 && road(z)));
  group.add(forest(outside.filter((s) => s.k > 0.7 && s.z < h - 1).map((s) => ({ x: s.x, z: s.z, s: 0.75 + s.k * 0.5 })), 5));
  group.add(tuftMesh(outside.filter((s) => s.k <= 0.7)));

  return { group, floor: [ground], windowGlass: new THREE.MeshStandardMaterial(), cutaway() {}, animate() {} };
}
