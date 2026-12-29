// VILLAGE IN NATURE 22 DEC (owner: the houses were "boxy lookalikes"): bodies of their own for part of the town's houses, each with a clear
// silhouette and use: a low thatched COTTAGE with a hipped roof that dips over its door, a plank BARN under a gambrel roof with big crossed doors
// and hay in the loft, the WINDMILL (its sails turn: squareWorld3d.ts, one small mesh), the little stone CHAPEL with a bell and a spire, the open
// WORKSHOP with barrels under its upper floor. Same frame as townHouses3d.ts (local +z = the front), same footprint and heights (HouseDims), so
// the fade, the smoke and the map need nothing new. Cheap pieces only (townPieces3d.ts), painted by nature/paint3d.ts, baked per block.
// Original code-built art. No rules here.
import * as THREE from 'three';
import type { FacadeLook, HouseShape, TownBuilding } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { gableSnow, pillow, ringSnow, spire } from './snowCap3d.ts';
import { backLife } from './townBacks3d.ts';
import { pictureOf, pictureWindow } from './townPictures3d.ts';
import { chimney, chimneyLocal, littleSnow, plasterOf, roof, tileTone, type HouseDims } from './townRoofs3d.ts';
import { boxFaces, cone, disc, leaf, openBox, plate, poly, shell, STRAW, tint, tube, wallLantern, type Tone } from './townPieces3d.ts';

type P = THREE.Object3D;
type V3 = readonly [number, number, number];

/** Warm lit glass, or the dark one. */
const LIT = (): THREE.Material => mat('orange', 1.05);

/** A small deep-set window with a sill and open shutters on the plane z. */
function win(p: P, x: number, y: number, z: number, w: number, h: number, lit: boolean, timber: Tone, shutters: Tone | null): void {
  plate(p, w + 0.14, h + 0.14, timber, x, y - 0.07, z);
  plate(p, w, h, lit ? LIT() : 'navy', x, y, z + 0.01);
  plate(p, 0.04, h, timber, x, y, z + 0.02);
  plate(p, w, 0.04, timber, x, y + h / 2, z + 0.02);
  openBox(p, w + 0.24, 0.07, 0.12, timber, x, y - 0.12, z + 0.05);
  if (shutters) for (const s of [-1, 1]) {
    const m = plate(p, 0.24, h + 0.08, shutters, x + s * (w / 2 + 0.17), y - 0.04, z + 0.06);
    m.rotation.y = -s * 0.5;
  }
}

/** A plank door under a round head with iron straps and a doorstep. */
function door(p: P, x: number, z: number, w: number, h: number, wood: Tone, timber: Tone): void {
  const head = (r: number, c: Tone, dz: number): void => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 7, 0, Math.PI), typeof c === 'string' ? mat(c) : c);
    m.position.set(x, h, z + dz);
    p.add(m);
  };
  plate(p, w + 0.18, h, timber, x, 0, z);
  head(w / 2 + 0.09, timber, 0);
  plate(p, w, h - 0.05, wood, x, 0.05, z + 0.012);
  head(w / 2, wood, 0.012);
  for (const y of [0.3, h - 0.12]) plate(p, w * 0.8, 0.05, 'night', x - w * 0.08, y, z + 0.02);
  plate(p, 0.07, 0.07, 'gold', x + w * 0.32, h * 0.55, z + 0.022);
  openBox(p, w + 0.4, 0.07, 0.34, 'silver', x, 0, z + 0.17);
}

/** A flower box with leaves and blooms under a window. */
function box3(p: P, x: number, y: number, z: number, blooms: readonly Tone[]): void {
  openBox(p, 0.7, 0.13, 0.18, 'walnut', x, y - 0.2, z + 0.1);
  painted(plate(p, 0.66, 0.16, 'green', x, y - 0.06, z + 0.1, 'y'), 'leaves');
  blooms.forEach((c, i) => plate(p, 0.14, 0.11, c, x + (i - 1) * 0.21, y - 0.08 + (i % 2) * 0.03, z + 0.13));
}

/** The walls of a one-floor body: plaster over a fieldstone foot, timber corners and a top beam on all four sides. */
function walls(g: P, h: HouseDims, body: Tone, pat: 'plaster' | 'stone' | 'planks', timber: Tone | null): void {
  const { W, D, wallH } = h;
  painted(boxFaces(g, W - 0.08, wallH, D - 0.08, body, 0, 0, 0, [0, 1, 4, 5]), pat);
  if (pat !== 'stone') painted(shell(g, W + 0.02, 0.36, D + 0.02, 'steel', 0, 0, 0), 'stone');
  if (!timber) return;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxFaces(g, 0.16, wallH, 0.16, timber, sx * (W / 2 - 0.06), 0, sz * (D / 2 - 0.06), [0, 1, 4, 5]);
  shell(g, W + 0.04, 0.12, D + 0.04, timber, 0, wallH - 0.14, 0);
}

/** A hipped BELL-CAST roof in two layers, thick at the eave: thatch or tiles. */
function bellRoof(g: P, b: TownBuilding, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const { W, D, wallH, ridgeY } = h;
  const thatch = b.roof === 'thatch';
  const pat = thatch ? 'thatch' : 'tiles';
  const [t0, t1] = look.tiles;
  const [a, c, under] = thatch || t0 === 'navy' ? [tint(t0, t1, 0.15), tint(t0, t1, 0.6), tint(t0, 'walnut', 0.35)] : [tileTone(t0), tileTone(t0, 0.1), tileTone(t0, 0.5)];
  const [ex, ez] = [W / 2 + 0.34, D / 2 + 0.34];
  const along = W >= D;
  const hip = Math.min(ex, ez) * 0.72;
  const [rx, rz] = along ? [ex - hip, 0.001] : [0.001, ez - hip];
  // Two layers: the lower skirt a little flatter than the top (a bell-cast roof), each with a thick shaded edge.
  const at = (k: number, y: number, grow = 0): V3[] => {
    const x = rx + (ex - rx) * k + grow;
    const z = rz + (ez - rz) * k + grow;
    return [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]];
  };
  const [y0, y1, y2] = [ridgeY, wallH + (ridgeY - wallH) * 0.42, wallH - 0.16];
  const rings: [V3[], V3[], Tone][] = [[at(0, y0), at(0.56, y1), a], [at(0.5, y1 + 0.06, 0.02), at(1, y2 + 0.05), c]];
  const outs: V3[] = [[0, 1, 1], [1, 1, 0], [0, 1, -1], [-1, 1, 0]];
  rings.forEach(([top, low, tone], i) => {
    if (snow && i === 0) return; // under the snow
    for (let s = 0; s < 4; s++) painted(poly(g, tone, [top[s]!, top[(s + 1) % 4]!, low[(s + 1) % 4]!, low[s]!], outs[s]!), pat);
    // The cut edge of the layer: a dark band under it.
    const e = low;
    const dy = i === 0 ? 0.1 : 0.17;
    for (let s = 0; s < 4; s++) {
      const [p0, p1] = [e[s]!, e[(s + 1) % 4]!];
      painted(poly(g, under, [p0, p1, [p1[0], p1[1] - dy, p1[2]], [p0[0], p0[1] - dy, p0[2]]], outs[s]!), thatch ? 'thatch' : 'planks');
    }
  });
  if (snow) {
    // One pillow over the hips: the surface at k from the ridge to the eave, kinked where the lower skirt begins.
    const y = (k: number): number => (k < 0.56 ? y0 + ((y1 - y0) * k) / 0.56 : y1 + 0.06 + ((y2 + 0.05 - y1 - 0.06) * (k - 0.56)) / 0.44);
    ringSnow(g, {
      sides: 4, lobes: 2, seed: Math.round(W * 7 + D * 3 + b.col), mid: 0.6, thick: 0.2,
      at: (t, k) => {
        const s = Math.floor(t * 4 + 1e-6) % 4;
        const f = t * 4 - Math.floor(t * 4 + 1e-6);
        const c4 = at(k, y(k));
        const [p0, p1] = [c4[s]!, c4[(s + 1) % 4]!];
        return [p0[0] + (p1[0] - p0[0]) * f, y(k), p0[2] + (p1[2] - p0[2]) * f];
      },
    });
    return;
  }
  // The ridge: a fat roll with crossed pegs.
  const roll = tube(g, 0.13, 0.13, (along ? rx : rz) * 2 + 0.4, look.ridge, 0, 0, 0, 6);
  roll.position.set(0, ridgeY + 0.03, 0);
  roll.rotation.set(along ? 0 : Math.PI / 2, 0, along ? Math.PI / 2 : 0);
}

/** THE COTTAGE: a hipped thatch, thick at the eave, that lifts a little over the door. */
function cottage(g: P, b: TownBuilding, h: HouseDims, look: FacadeLook, seed: number, snow: boolean, yard: boolean): void {
  const { W, D } = h;
  walls(g, h, plasterOf(look), 'plaster', look.timber);
  bellRoof(g, b, h, look, snow);
  if (look.chimney) chimney(g, h, look.chimneyKind, snow);
  const z = D / 2 + 0.03;
  door(g, -W / 4, z, 0.62, 0.86, tint(look.shutters, 'walnut', 0.25), look.timber);
  win(g, W / 4.4, 0.62, z, 0.56, 0.46, true, look.timber, look.shutters);
  box3(g, W / 4.4, 0.6, z, look.boxes[0] ?? ['red', 'butter', 'white']);
  // Ivy up one corner, a window on every other side.
  painted(plate(g, 0.5, 1.0, 'forest', W / 2 - 0.2, 0.1, z + 0.02), 'leaves');
  for (const [yaw, d, l] of [[Math.PI / 2, W / 2, D], [-Math.PI / 2, W / 2, D], [Math.PI, D / 2, W]] as const) {
    const f = new THREE.Group();
    f.rotation.y = yaw;
    const inn = new THREE.Group();
    inn.position.z = d + 0.03;
    f.add(inn);
    g.add(f);
    const back = yaw === Math.PI;
    const side = (seed + Math.round(yaw)) % 2 ? 1 : -1;
    pictureWindow(inn, back ? -side * l * 0.2 : ((seed % 3) - 1) * l * 0.16, 0.6, 0, pictureOf(look.shutters), (seed + l) % 2 < 1, 0.86);
    if (!yard && back && l > 3.4) backLife(inn, { len: l, z: 0.004, wallH: h.wallH, seed: seed * 2 + (side > 0 ? 1 : 0), foot: 0.36, door: look.shutters, snow });
  }
}

/** 24 DEC THE CORNER SHOP (the market stalls sheet): blue bell-cast tiles, a little gabled PORCH on two posts over the round-headed door, a round lit
 * shop window over a flower box, a lantern, a stepped stone chimney and ivy down one corner. */
function cornerShop(g: P, b: TownBuilding, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const { W, D, wallH } = h;
  const wood = tint('walnut', 'oak', 0.6);
  const stone = tint('steel', 'silver', 0.45);
  walls(g, h, 'cream', 'plaster', wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) painted(shell(g, 0.34, 0.42, 0.34, stone, sx * (W / 2 - 0.04), 0, sz * (D / 2 - 0.04)), 'stone');
  bellRoof(g, b, h, look, snow);
  // The chimney: a broad foot out of the roof, a slimmer stack, a cap stone (the smoke rises from chimneyLocal).
  const c = chimneyLocal(h, look.chimneyKind);
  painted(shell(g, 0.74, 1.1, 0.7, stone, c.x, wallH + 0.1, c.z), 'stone');
  painted(shell(g, 0.54, c.y - wallH - 1.32, 0.52, stone, c.x, wallH + 1.2, c.z), 'stone');
  if (!snow) shell(g, 0.72, 0.13, 0.68, 'silver', c.x, c.y - 0.13, c.z);
  else {
    pillow(g, 0.82, 0.78, 0.26, c.x, c.y - 0.13, c.z);
    tube(g, 0.1, 0.12, 0.2, 'clay', c.x, c.y, c.z);
    plate(g, 0.13, 0.13, 'outline', c.x, c.y + 0.19, c.z, 'y');
  }
  const z = D / 2 + 0.03;
  // The porch.
  const px = -W / 4;
  const zf = D / 2 + 0.56;
  const [peak, low, half] = [2.16, 1.36, 0.82];
  for (const s of [-1, 1] as const) {
    painted(poly(g, tint(look.tiles[0], look.tiles[1], 0.3), [[px, peak, zf], [px, peak, 0.55], [px + s * half, low, 0.9], [px + s * half, low, zf]], [s, 1, 0]), 'tiles');
    poly(g, wood, [[px, peak + 0.05, zf + 0.01], [px + s * half, low + 0.05, zf + 0.01], [px + s * half, low - 0.13, zf + 0.01], [px, peak - 0.18, zf + 0.01]], [0, 0, 1]);
    poly(g, wood, [[px + s * half, low + 0.05, zf + 0.01], [px + s * half, low + 0.05, D / 2], [px + s * half, low - 0.13, D / 2], [px + s * half, low - 0.13, zf + 0.01]], [s, 0, 0]);
    boxFaces(g, 0.15, low - 0.1, 0.15, wood, px + s * 0.62, 0.2, zf - 0.14, [0, 1, 4, 5]);
    painted(shell(g, 0.26, 0.26, 0.26, stone, px + s * 0.62, 0, zf - 0.14), 'stone');
  }
  if (snow) littleSnow(g, px, zf + 0.04, 0.6, half, peak + 0.02, low + 0.02);
  painted(poly(g, 'cream', [[px - half + 0.1, low - 0.02, zf - 0.08], [px + half - 0.1, low - 0.02, zf - 0.08], [px, peak - 0.08, zf - 0.08]], [0, 0, 1]), 'plaster');
  shell(g, half * 2 - 0.1, 0.13, 0.12, wood, px, low - 0.06, zf - 0.1);
  shell(g, 0.17, 0.26, 0.16, wood, px, peak - 0.14, zf);
  door(g, px, z, 0.66, 0.84, 'oak', wood);
  wallLantern(g, px - 0.62, 0.72, zf - 0.08);
  // The round-headed shop window.
  const wx = W / 4.2;
  const pane = (r: number, tone: Tone, dz: number): void => {
    plate(g, r * 2, 0.34, tone, wx, 0.56, z + dz);
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 7, 0, Math.PI), typeof tone === 'string' ? mat(tone) : tone);
    m.position.set(wx, 0.9, z + dz);
    g.add(m);
  };
  pane(0.44, wood, 0);
  pane(0.34, LIT(), 0.012);
  plate(g, 0.05, 0.66, wood, wx, 0.56, z + 0.02);
  plate(g, 0.68, 0.05, wood, wx, 0.86, z + 0.02);
  box3(g, wx, 0.6, z, ['white', 'butter', 'white']);
  // Ivy from the eave down the front corner and round it: leaves in two greens.
  for (let i = 0; i < 9; i++) {
    const side = i % 3 === 2;
    const y = 1.5 - Math.floor(i / 3) * 0.36 - (i % 3) * 0.1;
    const o: V3 = side ? [1, 0.2, 0] : [0, 0.2, 1];
    const at: V3 = side ? [W / 2 + 0.2, y, D / 2 - 0.12] : [W / 2 - 0.02 - (i % 3) * 0.24, y, D / 2 + 0.2];
    leaf(g, i % 2 ? 'lime' : 'green', i % 2 ? 'green' : 'forest', at, [at[0] + (side ? 0.05 : (i % 2 ? 0.08 : -0.06)), y - 0.36, at[2]], side ? [0, 0, 0.32] : [0.32, 0, 0], o, -0.05);
  }
  // Timber braces and one small window on the sides, braces alone at the back (as the sheet).
  for (const [yaw, d, l, w] of [[Math.PI / 2, W / 2, D, true], [-Math.PI / 2, W / 2, D, true], [Math.PI, D / 2, W, false]] as const) {
    const f = new THREE.Group();
    f.rotation.y = yaw;
    const inn = new THREE.Group();
    inn.position.z = d + 0.03;
    f.add(inn);
    g.add(f);
    if (w) win(inn, 0, 0.66, 0, 0.44, 0.4, false, wood, null);
    else shell(inn, 0.14, wallH - 0.4, 0.05, wood, 0, 0.36, 0);
    for (const s of [-1, 1]) for (const e of w ? [1] : [1, 0]) {
      const x = s * (e ? l / 2 - 0.36 : 0.3);
      const m = plate(inn, 0.1, 0.62, wood, x, wallH - 0.72, 0.008);
      m.rotation.z = -s * (e ? 0.72 : -0.72);
    }
  }
}

/** THE BARN: board walls on a stone foot, a gambrel roof, big doors with white crosses, hay in the loft door. */
function barn(g: P, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const { W, D, wallH, ridgeY } = h;
  const board = tint('rust', 'walnut', 0.35);
  walls(g, h, board, 'planks', 'walnut');
  const r = new THREE.Group();
  if (h.ridge === 'z') r.rotation.y = Math.PI / 2;
  g.add(r);
  const [len, half] = h.ridge === 'x' ? [W + 0.36, D / 2 + 0.32] : [D + 0.36, W / 2 + 0.32];
  const rise = ridgeY - wallH;
  const prof: [number, number][] = [[0, ridgeY], [half * 0.56, wallH + rise * 0.66], [half, wallH - 0.12]];
  const [t0, t1] = look.tiles;
  const pat = look.tiles[0] === 'sand' ? 'thatch' : 'tiles';
  const tones: Tone[] = [tint(t0, t1, 0.1), tint(t0, t1, 0.5)];
  for (const s of [1, -1] as const)
    for (let i = 0; i < 2; i++) {
      const [[u0, y0], [u1, y1]] = [prof[i]!, prof[i + 1]!];
      if (!snow || i === 1) painted(poly(r, tones[i]!, [[-len / 2, y0, s * u0], [len / 2, y0, s * u0], [len / 2, y1, s * u1], [-len / 2, y1, s * u1]], [0, 1, s]), pat);
      for (const sx of [-1, 1] as const) poly(r, 'walnut', [[sx * len / 2, y0 + 0.03, s * u0], [sx * len / 2, y1 + 0.03, s * u1], [sx * len / 2, y1 - 0.13, s * u1], [sx * len / 2, y0 - 0.13, s * u0]], [sx, 0, 0]);
      if (i === 1) poly(r, 'walnut', [[-len / 2, y1 - 0.13, s * u1], [len / 2, y1 - 0.13, s * u1], [len / 2, y1 + 0.02, s * u1], [-len / 2, y1 + 0.02, s * u1]], [0, 0, s]);
    }
  if (snow) gableSnow(r, { len: len + 0.02, run: half, yAt: (u) => { const [a, b] = u < prof[1]![0] ? [prof[0]!, prof[1]!] : [prof[1]!, prof[2]!]; return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]) + 0.02; }, seed: Math.round(W * 11 + D), mid: 0.56 });
  else shell(r, len + 0.06, 0.1, 0.22, look.ridge, 0, ridgeY - 0.03, 0);
  // The board gables.
  const gx = len / 2 - 0.2;
  for (const sx of [-1, 1] as const) {
    const [u1, y1] = [prof[1]![0] - 0.03, prof[1]![1]];
    const u2 = half - 0.34;
    painted(poly(r, board, [[sx * gx, wallH - 0.05, -u2], [sx * gx, wallH - 0.05, u2], [sx * gx, y1, u1], [sx * gx, y1, -u1]], [sx, 0, 0]), 'planks');
    painted(poly(r, board, [[sx * gx, y1, -u1], [sx * gx, y1, u1], [sx * gx, ridgeY - 0.04, 0]], [sx, 0, 0]), 'planks');
    // The loft door with hay hanging out.
    const f = sx > 0 ? 'x+' : 'x-';
    plate(r, 0.7, 0.62, 'cream', sx * (gx + 0.01), wallH + 0.16, 0, f);
    plate(r, 0.56, 0.5, 'outline', sx * (gx + 0.02), wallH + 0.22, 0, f);
    painted(plate(r, 0.6, 0.3, STRAW, sx * (gx + 0.035), wallH + 0.12, 0, f), 'thatch');
  }
  const z = D / 2 + 0.03;
  const dw = Math.min(1.9, W * 0.46);
  plate(g, dw + 0.2, 1.26, 'cream', 0, 0, z);
  for (const s of [-1, 1]) {
    painted(plate(g, dw / 2 - 0.05, 1.12, tint('rust', 'walnut', 0.1), (s * dw) / 4, 0.03, z + 0.012), 'planks');
    for (const k of [-1, 1]) {
      const bar = plate(g, 0.09, Math.hypot(dw / 2 - 0.1, 1.1), 'cream', 0, 0, 0);
      bar.position.set((s * dw) / 4, 0.59, z + 0.022);
      bar.rotation.z = k * Math.atan2(dw / 2 - 0.1, 1.1);
    }
  }
  // A lantern by the door, a leaning ladder's worth of rails, a hay bale and a milk churn.
  painted(shell(g, 0.66, 0.42, 0.42, STRAW, W / 2 - 0.55, 0, z + 0.26), 'thatch');
  painted(tube(g, 0.1, 0.15, 0.42, 'silver', -W / 2 + 0.45, 0, z + 0.22, 7), 'none');
  openBox(g, 0.15, 0.2, 0.13, mat('gold', 1.5), dw / 2 + 0.32, 1.0, z + 0.06);
  for (const [yaw, d] of [[Math.PI / 2, W / 2], [-Math.PI / 2, W / 2], [Math.PI, D / 2]] as const) {
    const f = new THREE.Group();
    f.rotation.y = yaw;
    g.add(f);
    win(f, 0, 0.68, d + 0.03, 0.5, 0.34, false, 'cream', null);
  }
}

/** Where the windmill's sails turn: the axle's end in the house frame, and the sails' reach. */
export const SAILS = { y: 4.15, out: 1.42, reach: 1.95 } as const;
/** THE WINDMILL: a tapering eight-sided plaster tower on a stone foot, a gallery, a turning cap. The sails are a mesh of their own. */
function windmill(g: P, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const R = Math.min(h.W, h.D) / 2 - 0.16;
  const tower = (r0: number, r1: number, y0: number, y1: number, c: Tone, pat: 'plaster' | 'stone' | 'planks' | 'tiles' | 'none', sides = 8): THREE.Mesh => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true, Math.PI / 8).toNonIndexed(), typeof c === 'string' ? mat(c) : c);
    t.geometry.computeVertexNormals();
    t.position.y = (y0 + y1) / 2;
    t.castShadow = true;
    t.receiveShadow = true;
    g.add(t);
    return painted(t, pat);
  };
  tower(R, R * 0.93, 0, 0.95, 'steel', 'stone');
  tower(R * 0.93, R * 0.62, 0.95, 3.85, 'cream', 'plaster');
  for (const [y, k] of [[0.95, 0.95], [2.35, 0.795]] as const) tower(R * k, R * k, y - 0.06, y + 0.06, 'walnut', 'none');
  // The cap: a shingled dome with a finial, looking the way of the front.
  tower(R * 0.72, R * 0.7, 3.8, 4.0, 'walnut', 'planks');
  const cap = tileTone('crimson');
  tower(R * 0.8, R * 0.5, 3.98, 4.72, cap, 'tiles');
  if (snow) ringSnow(g, { sides: 8, seed: 5, mid: 0.6, thick: 0.18, at: (t, k) => { const [r, y] = k < 0.62 ? [(R * 0.5 * k) / 0.62, 5.3 - (0.58 * k) / 0.62] : [R * 0.5 + (R * 0.3 * (k - 0.62)) / 0.38, 4.72 - (0.74 * (k - 0.62)) / 0.38]; const a = t * Math.PI * 2 + Math.PI / 8; return [Math.sin(a) * r, y, Math.cos(a) * r]; } });
  else tower(R * 0.5, 0.02, 4.72, 5.3, cap, 'tiles');
  cone(g, 0.08, 0.4, 'gold', 0, 5.22, 0);
  // The axle stub.
  const ax = tube(g, 0.15, 0.18, SAILS.out - R * 0.5, 'walnut', 0, 0, 0, 6);
  ax.position.set(0, SAILS.y, (SAILS.out + R * 0.5) / 2);
  ax.rotation.x = Math.PI / 2;
  // Door, windows up the tower on four sides.
  const z0 = R * 0.93;
  door(g, 0, z0, 0.66, 0.84, look.shutters, 'walnut');
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.rotation.y = (i * Math.PI) / 2;
    g.add(f);
    for (const y of i % 2 ? [1.3, 2.7] : [1.75]) {
      const r = (R * 0.93 + ((R * 0.62 - R * 0.93) * (y - 0.95)) / 2.9) * Math.cos(Math.PI / 8);
      win(f, 0, y, r + 0.05, 0.36, 0.42, i !== 2, 'walnut', null);
    }
  }
  // Flour sacks by the door.
  for (const [x, s] of [[0.75, 1], [1.02, 0.8]] as const) painted(tube(g, 0.1 * s, 0.19 * s, 0.36 * s, 'cream', x, 0, z0 + 0.16, 6), 'none');
}

/** The sails, turning round local z, hub in the origin: four lattice arms with cream cloth (two-sided). */
export function windmillSails(p: P): void {
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Group();
    a.rotation.z = (i * Math.PI) / 2 + 0.3;
    p.add(a);
    shell(a, 0.09, SAILS.reach, 0.08, 'walnut', 0, 0, 0);
    for (const s of [1, -1]) {
      const c = plate(a, 0.5, SAILS.reach - 0.55, i % 2 ? 'cream' : tint('cream', 'crimson', 0.55), 0.29, 0.5, s * 0.02);
      if (s < 0) c.rotation.y = Math.PI;
      for (let k = 0; k < 4; k++) {
        const bar = plate(a, 0.56, 0.05, 'oak', 0.27, 0.5 + k * 0.45, s * 0.035);
        if (s < 0) bar.rotation.y = Math.PI;
      }
    }
  }
  const hub = tube(p, 0.17, 0.17, 0.2, 'gold', 0, 0, 0, 8);
  hub.position.set(0, 0, 0.02);
  hub.rotation.x = Math.PI / 2;
  disc(p, 0.17, 'gold', 0, 0, 0.12, 8);
}

/** THE CHAPEL: rough stone under a steep slate roof, tall round-headed lit windows, a bell turret with a spire over the door. */
function chapel(g: P, h: HouseDims, look: FacadeLook, seed: number, snow: boolean): void {
  const { W, D, wallH, ridgeY } = h;
  walls(g, h, tint('silver', 'tan', 0.35), 'stone', null);
  roof(g, h, { ...look, plaster: 'silver', wash: 'tan', landmark: 'hall' }, seed, snow);
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) shell(g, 0.2, wallH * 0.8, 0.24, 'steel', sx * (W / 2 + 0.06), 0, sz * (D / 2 - 0.3));
  const arch = (p: P, x: number, y: number, z: number, w: number, hh: number): void => {
    for (const [k, c, dz] of [[0.09, 'slate', 0], [0, LIT(), 0.012]] as const) {
      plate(p, w + k * 2, hh, c, x, y, z + dz);
      const m = new THREE.Mesh(new THREE.CircleGeometry(w / 2 + k, 7, 0, Math.PI), typeof c === 'string' ? mat(c) : c);
      m.position.set(x, y + hh, z + dz);
      p.add(m);
    }
    plate(p, 0.04, hh + w / 2, 'dusk', x, y, z + 0.02);
  };
  for (const s of [1, -1]) {
    const f = new THREE.Group();
    f.rotation.y = (s * Math.PI) / 2;
    g.add(f);
    for (const x of [-D / 4.6, D / 4.6]) arch(f, x, 0.55, W / 2 + 0.03, 0.3, 0.42);
  }
  const z = D / 2 + 0.03;
  door(g, 0, z, 0.72, 0.86, 'crimson', 'walnut');
  disc(g, 0.27, 'slate', 0, wallH + 0.42, z, 10);
  disc(g, 0.2, LIT(), 0, wallH + 0.42, z + 0.012, 10);
  // The bell turret on the front end of the ridge.
  const [tz, ty] = [D / 2 - 0.45, ridgeY - 0.3];
  painted(shell(g, 0.62, 0.4, 0.62, 'silver', 0, ty, tz), 'stone');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) shell(g, 0.12, 0.5, 0.12, 'walnut', sx * 0.23, ty + 0.4, tz + sz * 0.23);
  tube(g, 0.08, 0.16, 0.24, 'gold', 0, ty + 0.52, tz, 7);
  painted(cone(g, 0.56, 1.0, 'dusk', 0, ty + 0.88, tz, 4), 'tiles');
  if (snow) ringSnow(g, { sides: 4, seed: 3, thick: 0.09, tip: 0.86, notch: 0.6, at: spire(0, tz, 0.56, ty + 0.88, ty + 1.88, 4, Math.PI / 4) });
  cone(g, 0.06, 0.3, 'gold', 0, ty + 1.8, tz);
}

/** THE WORKSHOP: an open ground floor on posts with a bench, barrels and hoops in it, a timbered upper floor under a wide shingle roof. */
function workshop(g: P, b: TownBuilding, h: HouseDims, look: FacadeLook, seed: number, snow: boolean): void {
  const { W, D, wallH } = h;
  const low = 1.3;
  const plaster = plasterOf(look);
  // The back room, the floor of the open part, the posts and the beam.
  painted(shell(g, W - 0.08, low, D * 0.42, tint('oak', 'walnut', 0.4), 0, 0, -D * 0.29 + 0.03), 'planks');
  plate(g, W - 0.1, D * 0.6, 'oak', 0, 0.03, D * 0.2, 'y');
  painted(shell(g, W - 0.04, wallH - low, D - 0.06, plaster, 0, low, 0), 'plaster');
  for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) {
    shell(g, 0.17, low, 0.17, 'walnut', x, 0, D / 2 - 0.12);
    for (const s of [-1, 1]) if (Math.abs(x + s * 0.3) < W / 2) {
      const br = plate(g, 0.1, 0.46, 'walnut', x + s * 0.17, low - 0.42, D / 2 - 0.03);
      br.rotation.z = -s * 0.75;
    }
  }
  shell(g, W + 0.04, 0.15, D + 0.02, look.timber, 0, low - 0.06, 0);
  roof(g, h, look, seed, snow);
  if (look.chimney) chimney(g, h, look.chimneyKind, snow);
  // In the shed: barrels (one lying), a bench with tools, a warm lantern.
  const cask = (x: number, z: number, s: number): void => {
    tube(g, 0.25 * s, 0.2 * s, 0.3 * s, 'oak', x, 0, z, 7);
    tube(g, 0.2 * s, 0.25 * s, 0.3 * s, 'oak', x, 0.3 * s, z, 7);
    tube(g, 0.262 * s, 0.262 * s, 0.06, 'night', x, 0.27 * s, z, 7);
    const lid = disc(g, 0.2 * s, 'tan', x, 0.59 * s, z, 7);
    lid.rotation.x = -Math.PI / 2;
  };
  cask(-W / 2 + 0.55, 0.5, 1);
  cask(-W / 2 + 1.1, 0.35, 0.85);
  cask(-W / 2 + 0.7, 0.05, 0.9);
  shell(g, 1.3, 0.09, 0.5, 'tan', W / 4, 0.55, 0.35);
  for (const s of [-1, 1]) shell(g, 0.1, 0.55, 0.4, 'walnut', W / 4 + s * 0.5, 0, 0.35);
  painted(tube(g, 0.24, 0.24, 0.07, 'night', W / 4 - 0.2, 0.64, 0.35, 8), 'none');
  shell(g, 0.14, 0.2, 0.14, mat('gold', 1.5), 0.32, 0.95, D / 2 - 0.12);
  // The upper floor: posts, braces, lit windows on every side.
  const y0 = low + 0.36;
  for (const [yaw, d, l, n] of [[0, D / 2 - 0.03, W, 2], [Math.PI, D / 2 - 0.03, W, 2], [Math.PI / 2, W / 2 - 0.02, D, 1], [-Math.PI / 2, W / 2 - 0.02, D, 1]] as const) {
    const f = new THREE.Group();
    f.rotation.y = yaw;
    g.add(f);
    const z = d + 0.012;
    for (const s of [-1, 1]) {
      plate(f, 0.13, wallH - low, look.timber, s * (l / 2 - 0.08), low, z);
      plate(f, 0.09, (wallH - low) * 0.95, look.timber, s * (l / 2 - 0.4), low + 0.02, z).rotation.z = s * 0.45;
    }
    plate(f, l, 0.12, look.timber, 0, wallH - 0.12, z);
    for (let i = 0; i < n; i++) win(f, n === 1 ? 0 : (i - 0.5) * l * 0.36, y0, z + 0.004, 0.46, 0.44, (seed + i) % 3 !== 0, look.timber, yaw === 0 ? look.shutters : null);
  }
  void b;
}

/** Builds a shaped house in its own frame `g`. */
export function shapedHouse(g: P, shape: HouseShape, b: TownBuilding, h: HouseDims, look: FacadeLook, seed: number, snow: boolean, yard = false): void {
  if (shape === 'cottage') cottage(g, b, h, look, seed, snow, yard);
  else if (shape === 'shop') cornerShop(g, b, h, look, snow);
  else if (shape === 'barn') barn(g, h, look, snow);
  else if (shape === 'windmill') windmill(g, h, look, snow);
  else if (shape === 'chapel') chapel(g, h, look, seed, snow);
  else workshop(g, b, h, look, seed, snow);
}
