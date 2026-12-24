// THE BREWING CORNER, close by (24 Dec, sheet v3-kok): the copper kettle on its bricks, a pipe, and the oak vat with the meter in its own staves: a tall
// sight glass that fills with the drink. The kettle's small glass empties while the vat's fills. LOOK ONLY (ui/stationWork.ts feeds it).
import { brass, bubbles, dice, drinkTones, ell, ink, inside, mix, ramp, rbox, rivet, shape, sheet, Still, wood, type Pen } from './ink.ts';
import { bricks, fire, hearth, shelf, steam, wall } from './kitchen.ts';
import type { Place, Seen } from './place.ts';

export interface BrewLook {
  drink: string;
  /** How far, 0..1. */
  done: number;
  ready: boolean;
}
export const BREW_VIEW: Seen = { mid: 522, wide: 980, top: 40, foot: 1112 };
/** The shelf the crops stand on (the panel lays their pictures there): its top, and where it starts and ends. */
export const BREW_SHELF = { x: 64, y: 196, w: 380 } as const;
const VAT = { x: 742, top: 236, foot: 1070, r: 206, belly: 244 };
const GLASS = { x: 742 - 41, y: 420, w: 82, h: 400 };
const KET = { x: 262, y: 654, rx: 176, ry: 158 };
const COPPER: readonly (readonly [number, string])[] = [[0, '#7d3f2c'], [0.14, '#b0684a'], [0.3, '#e0a184'], [0.42, '#c07a5a'], [0.7, '#9a5238'], [0.9, '#73382a'], [1, '#8a4a36']];

const PIPE = 'M262 470 V356 C262 324 280 306 312 306 H640 C668 306 682 292 682 262';
function pipe(g: Pen): void {
  const p = shape(PIPE);
  ink(g, p, null, 42);
  ink(g, p, null, 30, '#a55c42');
  g.save();
  g.translate(-5, -5);
  ink(g, p, null, 7, '#e3aa8e');
  g.restore();
  for (const [x, y, w, h] of [[234, 416, 56, 22], [456, 280, 22, 54]] as const) ink(g, rbox(x, y, w, h, 7), ramp(g, x, y, x + w, y + h, [[0, '#d99a7c'], [1, '#7d3f2c']]), 5);
}

function kettle(g: Pen): void {
  const { x, y, rx, ry } = KET;
  g.fillStyle = 'rgba(36,28,26,.34)';
  g.fill(rbox(44, 1046, 440, 46, 22));
  const box = rbox(66, 790, 392, 284, 8);
  bricks(g, box, 60, 786, 404, 292, 57);
  hearth(g, x, 1074, 220, 150);
  const slab = rbox(50, 768, 424, 34, 8);
  ink(g, slab, ramp(g, 0, 768, 0, 802, [[0, '#7b7c82'], [1, '#3b3b41']]), 6);
  for (const s of [-1, 1]) {
    const h = new Path2D(`M${x + s * (rx - 44)} ${y - 112} C${x + s * (rx + 34)} ${y - 150} ${x + s * (rx + 44)} ${y - 48} ${x + s * (rx - 12)} ${y - 40}`);
    ink(g, h, null, 32);
    ink(g, h, null, 20, '#a55c42');
    ink(g, h, null, 5, '#dda184');
  }
  const body = shape(`M${x - 108} ${y - ry + 12} C${x - rx - 22} ${y - 90} ${x - rx - 20} ${y + 70} ${x - 98} ${y + 116} H${x + 98} C${x + rx + 20} ${y + 70} ${x + rx + 22} ${y - 90} ${x + 108} ${y - ry + 12} Z`);
  ink(g, body, ramp(g, x - rx, 0, x + rx, 0, COPPER), 0);
  inside(g, body, () => {
    g.fillStyle = ramp(g, 0, y - ry, 0, y + 120, [[0, 'rgba(255,236,226,.3)'], [0.3, 'rgba(255,236,226,0)'], [0.62, 'rgba(46,16,10,0)'], [1, 'rgba(46,16,10,.6)']]);
    g.fillRect(x - rx - 20, y - ry, rx * 2 + 40, ry * 2);
    g.fillStyle = 'rgba(255,246,240,.4)';
    g.fill(shape(`M${x - 116} ${y - 84} C${x - 152} ${y - 40} ${x - 150} ${y + 26} ${x - 126} ${y + 62} C${x - 128} ${y + 10} ${x - 122} ${y - 44} ${x - 92} ${y - 90} Z`));
    // The hammer's marks, few and soft.
    const r = dice(77);
    for (let i = 0; i < 9; i++) ink(g, ell(x - 50 + r() * 170, y - 90 + r() * 170, 13, 11), null, 3, 'rgba(90,40,26,.22)');
  });
  ink(g, body, null, 7);
  const lid = shape(`M${x - 122} ${y - ry + 22} C${x - 118} ${y - ry - 30} ${x - 52} ${y - ry - 44} ${x} ${y - ry - 44} C${x + 52} ${y - ry - 44} ${x + 118} ${y - ry - 30} ${x + 122} ${y - ry + 22} Z`);
  ink(g, lid, ramp(g, x - 122, 0, x + 122, 0, COPPER), 6);
  ink(g, rbox(x - 132, y - ry + 8, 264, 24, 12), ramp(g, x - 132, 0, x + 132, 0, COPPER), 6);
}

function vat(g: Pen): void {
  const { x, top, foot, r, belly } = VAT;
  g.fillStyle = 'rgba(36,28,26,.36)';
  g.fill(rbox(x - r - 14, foot - 26, r * 2 + 40, 50, 24));
  const side = (e: number): string => `M${x - r - e} ${top} C${x - belly - 22 - e} ${top + 270} ${x - belly - 22 - e} ${foot - 270} ${x - r - e} ${foot} H${x + r + e} C${x + belly + 22 + e} ${foot - 270} ${x + belly + 22 + e} ${top + 270} ${x + r + e} ${top} Z`;
  const body = shape(side(0));
  inside(g, body, () => {
    const n = 9;
    const each = (belly * 2 + 40) / n;
    for (let i = 0; i < n; i++) {
      const x0 = x - belly - 20 + i * each;
      wood(g, x0, top, each, foot - top, mix('#8f6a4d', i % 3 === 1 ? '#7a573e' : '#a27b5c', 0.6), 91 + i, true);
      g.fillStyle = 'rgba(40,26,18,.6)';
      g.fillRect(x0, top, 4, foot - top);
      g.fillStyle = 'rgba(255,240,222,.2)';
      g.fillRect(x0 + 4, top, 5, foot - top);
    }
    // Round: light left of the middle, dark at both sides.
    g.fillStyle = ramp(g, x - belly, 0, x + belly, 0, [[0, 'rgba(30,18,12,.48)'], [0.16, 'rgba(30,18,12,.08)'], [0.32, 'rgba(255,244,230,.2)'], [0.5, 'rgba(255,244,230,0)'], [0.76, 'rgba(30,18,12,.2)'], [1, 'rgba(30,18,12,.6)']]);
    g.fillRect(x - belly - 20, top, belly * 2 + 40, foot - top);
  });
  ink(g, body, null, 7);
  // Iron hoops follow the round.
  for (const [y, e] of [[top + 26, 6], [top + 150, 32], [foot - 226, 32], [foot - 64, 6]] as const) {
    const w = r + e;
    const hoop = shape(`M${x - w} ${y} Q${x} ${y + 24} ${x + w} ${y} V${y + 38} Q${x} ${y + 62} ${x - w} ${y + 38} Z`);
    ink(g, hoop, ramp(g, x - w, 0, x + w, 0, [[0, '#3f3f46'], [0.26, '#8a8b93'], [0.45, '#5b5b63'], [1, '#2d2d33']]), 6);
    for (const s of [-0.72, 0.72]) rivet(g, x + s * w, y + 30, 8, true);
  }
  // The lid.
  const lid = ell(x, top, r + 8, 30);
  inside(g, lid, () => wood(g, x - r - 10, top - 34, r * 2 + 20, 70, '#a27b5c', 99));
  ink(g, lid, null, 6);
  const grip = shape(`M${x + 40} ${top - 4} V${top - 34} C${x + 40} ${top - 46} ${x + 52} ${top - 50} ${x + 60} ${top - 50} H${x + 120} C${x + 132} ${top - 50} ${x + 140} ${top - 44} ${x + 140} ${top - 34} V${top - 4}`);
  ink(g, grip, null, 30);
  ink(g, grip, null, 18, '#8c664b');
  // The frame of the sight glass, let into the staves.
  const { x: gx, y: gy, w: gw, h: gh } = GLASS;
  brass(g, rbox(gx - 24, gy - 28, gw + 48, gh + 56, 30), gx - 24, gy - 28, gw + 48, gh + 56, 6);
  for (const s of [gy - 14, gy + gh + 14]) for (const q of [gx - 8, gx + gw + 8]) rivet(g, q, s, 7);
}

function tap(g: Pen): void {
  const x = VAT.x;
  const y = 912;
  brass(g, rbox(x - 30, y - 22, 60, 52, 16), x - 30, y - 22, 60, 52, 6);
  brass(g, shape(`M${x - 20} ${y + 24} H${x + 20} L${x + 24} ${y + 76} H${x - 24} Z`), x - 24, y + 24, 48, 52, 6);
  brass(g, rbox(x - 11, y - 50, 22, 34, 6), x - 11, y - 50, 22, 34, 5);
  brass(g, rbox(x - 46, y - 70, 92, 24, 12), x - 46, y - 70, 92, 24, 5);
}

/** A glass column: pale and empty, or full of the drink up to `level`. */
function column(g: Pen, x: number, y: number, w: number, h: number, level: number, drink: string, t: number, foam: boolean): void {
  const p = rbox(x, y, w, h, w / 2.6);
  const tone = drinkTones(drink);
  inside(g, p, () => {
    g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, '#a9a69f'], [0.4, '#e4e1da'], [1, '#aaa69e']]);
    g.fillRect(x, y, w, h);
    const top = y + h - h * level;
    if (level > 0.005) {
      g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, tone.mid], [0.35, tone.light], [1, tone.deep]]);
      g.fillRect(x, top, w, h);
      bubbles(g, x, top, w, y + h, t, 3, Math.round(w / 9), w * 0.075, 'rgba(255,250,230,.55)');
      if (foam) {
        g.fillStyle = '#f7f1e2';
        g.fill(rbox(x, top - w * 0.1, w, w * 0.24, 6));
      }
    }
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fill(rbox(x + w * 0.14, y + w * 0.3, w * 0.13, h - w * 0.8, 5));
  });
  ink(g, p, null, 6);
}

export class BrewDrawing {
  readonly canvas: HTMLCanvasElement;
  private readonly back = new Still();
  private last = 0;
  private level = -1;

  constructor(canvas: HTMLCanvasElement = document.createElement('canvas')) {
    this.canvas = canvas;
  }
  draw(k: BrewLook, at: Place, now: number, still = false): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const t = still ? 0 : (now / 1000) % 1000;
    const g = sheet(this.canvas, at.w, at.h, at.w / at.k);
    g.translate(-at.ux, -at.uy);
    const want = Math.max(0, Math.min(1, k.done));
    this.level = still || this.level < 0 ? want : this.level + (want - this.level) * Math.min(1, dt * 4);
    this.back.lay(g, `${at.k}|${at.ux}|${at.uy}`, (p) => {
      wall(p, at.uy - 10, at.uy + at.h / at.k);
      shelf(p, BREW_SHELF.x, BREW_SHELF.y, BREW_SHELF.w, 12);
      pipe(p);
      kettle(p);
      vat(p);
      tap(p);
    });
    fire(g, KET.x, 1070, 190, k.ready ? 0 : 1, t);
    if (!k.ready) steam(g, KET.x + 96, KET.y - 190, 90, 0.7, t);
    // The kettle's own glass empties while the vat's fills.
    const kx = KET.x + 92;
    brass(g, rbox(kx - 11, 548, 62, 26, 8), kx - 11, 548, 62, 26, 5);
    brass(g, rbox(kx - 11, 712, 62, 26, 8), kx - 11, 712, 62, 26, 5);
    column(g, kx, 568, 40, 150, 0.9 * (1 - this.level), k.drink, t, false);
    const { x, y, w, h } = GLASS;
    column(g, x, y, w, h, 0.95 * this.level, k.drink, t, this.level > 0.03);
    // Quarter marks beside it.
    for (let i = 1; i < 4; i++) ink(g, shape(`M${x + 4} ${y + h - h * 0.95 * (i / 4)} H${x + 22}`), null, 5, 'rgba(60,44,36,.6)');
    if (k.ready) {
      g.strokeStyle = '#5fe04a';
      g.lineWidth = 9;
      g.stroke(rbox(x - 30, y - 34, w + 60, h + 68, 36));
      this.jug(g, k.drink, t);
    }
  }

  /** Ready: a full mug under the tap. */
  private jug(g: Pen, drink: string, t: number): void {
    const [x, foot] = [VAT.x, 1096];
    const tone = drinkTones(drink);
    const ear = new Path2D(`M${x + 40} ${foot - 74} C${x + 92} ${foot - 84} ${x + 92} ${foot - 14} ${x + 40} ${foot - 24}`);
    ink(g, ear, null, 26);
    ink(g, ear, null, 14, '#c5c8d6');
    ink(g, shape(`M${x - 44} ${foot - 92} H${x + 44} L${x + 40} ${foot} H${x - 40} Z`), ramp(g, x - 44, 0, x + 44, 0, [[0, tone.mid], [0.35, tone.light], [1, tone.deep]]), 6);
    ink(g, rbox(x - 30, foot - 78, 10, 58, 5), 'rgba(255,255,255,.55)', 0);
    const wob = t ? Math.sin(t * 2) : 0;
    ink(g, shape(`M${x - 50} ${foot - 88} C${x - 60} ${foot - 118} ${x - 28} ${foot - 126 - wob} ${x - 12} ${foot - 116} C${x} ${foot - 132 + wob} ${x + 28} ${foot - 126} ${x + 30} ${foot - 114} C${x + 58} ${foot - 116} ${x + 60} ${foot - 88} ${x + 48} ${foot - 86} Z`), '#fbf7ec', 6);
  }
}

