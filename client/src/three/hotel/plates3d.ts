// DOOR PLATES of a landing (GH3, docs/PLAN-GRAND-HOTEL.md 2.3): ONE canvas atlas per landing (7 plates, one draw call), drawn by code: a brass
// plate, the name on one or two lines, 1-5 small stars, a tiny hat in the owner's hat colours and a plum 'Townsfolk' ribbon; your own plate has a
// gold rim and says 'Your room'. Pixel-crisp (nearest filter). The plate data comes from shared grandHotel.ts plateOf / landingOf.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, getClothing, type LandingDoor, type PaletteName, type Plate } from '@pixel-hotel/shared';

/** One plate on the atlas, in canvas px (the plate frame model is 1.2 x 0.42 units: about 3 : 1). */
export const PLATE_PX = { w: 120, h: 42 };
const COLS = 4;

const pal = (n: string): string => PALETTE[PALETTE_NAMES.indexOf(n as PaletteName)] ?? '#feae34';

/** Where plate i sits on the atlas (UV rect 0..1). */
export function plateUv(i: number, count: number): { u0: number; v0: number; u1: number; v1: number } {
  const rows = Math.ceil(count / COLS);
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return { u0: c / COLS, u1: (c + 1) / COLS, v0: 1 - (r + 1) / rows, v1: 1 - r / rows };
}

function drawPlate(g: CanvasRenderingContext2D, p: Plate, x: number, y: number): void {
  const { w, h } = PLATE_PX;
  g.fillStyle = p.own ? pal('butter') : pal('gold');
  g.fillRect(x, y, w, h);
  g.fillStyle = p.own ? pal('orange') : pal('walnut');
  g.fillRect(x, y, w, 2);
  g.fillRect(x, y + h - 2, w, 2);
  g.fillRect(x, y, 2, h);
  g.fillRect(x + w - 2, y, 2, h);
  // The hat: a tiny cap in its own colours (left), or a key for 'Your room' without a hat.
  if (p.hat) {
    const cols: readonly string[] = getClothing(p.hat)?.icon?.colors ?? ['crimson'];
    g.fillStyle = pal(cols[0] ?? 'crimson');
    g.fillRect(x + 6, y + 12, 16, 8);
    g.fillStyle = pal(cols[1] ?? cols[0] ?? 'crimson');
    g.fillRect(x + 4, y + 19, 20, 3);
  }
  g.fillStyle = pal('ink');
  g.font = `${p.lines.length > 1 ? 11 : 13}px 'Pixelify Sans', monospace`;
  g.textBaseline = 'top';
  const tx = x + (p.hat ? 28 : 8);
  p.lines.forEach((line, i) => g.fillText(line, tx, y + (p.lines.length > 1 ? 4 + i * 12 : 8), w - (tx - x) - 4));
  // Stars under the name.
  for (let s = 0; s < p.stars; s++) {
    g.fillStyle = pal('crimson');
    const sx = tx + s * 9;
    const sy = y + 30;
    g.fillRect(sx + 2, sy, 3, 7);
    g.fillRect(sx, sy + 2, 7, 3);
  }
  if (p.townsfolk) {
    g.fillStyle = pal('plum');
    g.fillRect(x + w - 34, y + h - 12, 32, 10);
    g.fillStyle = pal('cream');
    g.font = "7px 'Pixelify Sans', monospace";
    g.fillText('Townsfolk', x + w - 33, y + h - 11, 30);
  }
}

/** The atlas texture for a landing's doors (index = slot). */
export function plateAtlas(doors: readonly LandingDoor[]): THREE.CanvasTexture {
  const rows = Math.ceil(doors.length / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_PX.w * COLS;
  canvas.height = PLATE_PX.h * rows;
  const g = canvas.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = false;
    doors.forEach((d, i) => drawPlate(g, d.plate, (i % COLS) * PLATE_PX.w, Math.floor(i / COLS) * PLATE_PX.h));
  }
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One plate face (a plane with its part of the atlas), 1.2 x 0.42 units, facing +z. */
export function plateFace(material: THREE.Material, i: number, count: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(1.12, 0.38);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const r = plateUv(i, count);
  // PlaneGeometry uv order: (0,1) (1,1) (0,0) (1,0).
  uv.setXY(0, r.u0, r.v1);
  uv.setXY(1, r.u1, r.v1);
  uv.setXY(2, r.u0, r.v0);
  uv.setXY(3, r.u1, r.v0);
  return new THREE.Mesh(geo, material);
}
