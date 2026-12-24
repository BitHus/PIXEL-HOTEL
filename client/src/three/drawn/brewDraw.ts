// THE BREWING CORNER, close by (24 Dec, sheet v3-kok; second round: the owner liked the stove better). One big thing in the middle: the open oak
// vat, with your own doll stirring behind it. The copper kettle on its fire runs into it, and the meter is the tall glass in the vat's staves.
// LOOK ONLY (ui/stationPicture.ts feeds it).
import { fist, workDoll, type Worker } from './doll.ts';
import { brass, bubbles, dice, drinkTones, ell, ink, inside, mix, ramp, rbox, rivet, shape, sheet, Still, wood, type Pen } from './ink.ts';
import { bricks, fire, hearth, LINE, pane, shelf, steam, wall } from './kitchen.ts';
import type { Place, Seen } from './place.ts';
import { FAIR, type Outside } from './sky.ts';

export interface BrewLook {
  drink: string;
  mode: 'idle' | 'work' | 'ready';
  /** How far, 0..1. */
  done: number;
  brewer: Worker;
  /** Only the vat and its doll (the head of the panel: the choices stand where the kettle is). */
  alone?: boolean;
  out?: Outside;
}
export const BREW_VIEW: Seen = { mid: 520, wide: 960, top: 118, foot: 1112 };
/** The vat and its doll alone (the head of the panel while nothing brews). */
export const BREW_HEAD: Seen = { mid: 400, wide: 640, top: 118, foot: 1100 };
/** The shelf the crops stand on (the panel lays their pictures there). */
export const BREW_SHELF = { x: 620, y: 262, w: 350 } as const;
const VAT = { x: 396, top: 540, foot: 1080, r: 250, belly: 282 };
const GLASS = { x: 292, y: 648, w: 116, h: 330 };
const TAP = { x: 520, y: 880 };
/** The kettle is drawn at its own size and set down smaller behind the vat's shoulder. */
const KET = { x: 262, y: 654, rx: 176, ry: 158 };
const SET = { s: 0.8, x: 806 - 262 * 0.8, y: 1074 - 1074 * 0.8 };
const COPPER: readonly (readonly [number, string])[] = [[0, '#7d3f2c'], [0.14, '#b0684a'], [0.3, '#e0a184'], [0.42, '#c07a5a'], [0.7, '#9a5238'], [0.9, '#73382a'], [1, '#8a4a36']];
const SPOUT = { x: 566, y: 452 };

function pipe(g: Pen): void {
  const p = shape(`M806 590 V424 C806 398 790 384 764 384 H608 C580 384 ${SPOUT.x} 398 ${SPOUT.x} 426 V${SPOUT.y}`);
  ink(g, p, null, 42);
  ink(g, p, null, 30, '#a55c42');
  g.save();
  g.translate(-5, -5);
  ink(g, p, null, 7, '#e3aa8e');
  g.restore();
  for (const [x, y, w, h] of [[778, 530, 56, 22], [676, 358, 22, 54], [SPOUT.x - 29, SPOUT.y - 12, 58, 22]] as const) ink(g, rbox(x, y, w, h, 7), ramp(g, x, y, x + w, y + h, [[0, '#d99a7c'], [1, '#7d3f2c']]), 5);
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

/** The vat's far inside and rim: under the drink and the paddle. */
function rim(g: Pen): void {
  const { x, top, r } = VAT;
  const e = ell(x, top, r + 6, 52);
  inside(g, e, () => wood(g, x - r - 8, top - 56, r * 2 + 16, 112, '#b08863', 99));
  ink(g, e, null, 6);
  ink(g, ell(x, top + 2, r - 20, 38), '#3a2820', 5);
}

function vat(g: Pen): void {
  const { x, top, foot, r, belly } = VAT;
  g.fillStyle = 'rgba(36,28,26,.36)';
  g.fill(rbox(x - r - 24, foot - 26, r * 2 + 60, 52, 24));
  // The front of the tub: its upper edge is the near half of the rim.
  const body = shape(`M${x - r - 6} ${top} C${x - belly - 16} ${top + 170} ${x - belly - 16} ${foot - 170} ${x - r + 8} ${foot} H${x + r - 8} C${x + belly + 16} ${foot - 170} ${x + belly + 16} ${top + 170} ${x + r + 6} ${top} C${x + r + 6} ${top + 69} ${x - r - 6} ${top + 69} ${x - r - 6} ${top} Z`);
  inside(g, body, () => {
    const n = 11;
    const each = (belly * 2 + 40) / n;
    for (let i = 0; i < n; i++) {
      const x0 = x - belly - 20 + i * each;
      wood(g, x0, top, each, foot - top, mix('#96704f', i % 3 === 1 ? '#7f5b41' : '#a98261', 0.6), 91 + i, true);
      g.fillStyle = 'rgba(40,26,18,.6)';
      g.fillRect(x0, top, 4, foot - top);
      g.fillStyle = 'rgba(255,240,222,.2)';
      g.fillRect(x0 + 4, top, 5, foot - top);
    }
    g.fillStyle = ramp(g, x - belly, 0, x + belly, 0, [[0, 'rgba(30,18,12,.48)'], [0.16, 'rgba(30,18,12,.08)'], [0.32, 'rgba(255,244,230,.2)'], [0.5, 'rgba(255,244,230,0)'], [0.76, 'rgba(30,18,12,.2)'], [1, 'rgba(30,18,12,.6)']]);
    g.fillRect(x - belly - 20, top, belly * 2 + 40, foot - top);
    // The cut edge of the staves catches the light.
    ink(g, shape(`M${x - r - 6} ${top} C${x - r - 6} ${top + 69} ${x + r + 6} ${top + 69} ${x + r + 6} ${top}`), null, 20, 'rgba(255,236,212,.5)');
  });
  ink(g, body, null, 7);
  for (const [y, w] of [[top + 66, r + 17], [foot - 76, r + 14]] as const) {
    const hoop = shape(`M${x - w} ${y - 14} Q${x} ${y + 46} ${x + w} ${y - 14} V${y + 22} Q${x} ${y + 82} ${x - w} ${y + 22} Z`);
    ink(g, hoop, ramp(g, x - w, 0, x + w, 0, [[0, '#3f3f46'], [0.26, '#8a8b93'], [0.45, '#5b5b63'], [1, '#2d2d33']]), 6);
    for (const s of [-0.8, 0.8]) rivet(g, x + s * w, y + 15, 8, true);
  }
  const { x: gx, y: gy, w: gw, h: gh } = GLASS;
  brass(g, rbox(gx - 24, gy - 28, gw + 48, gh + 56, 34), gx - 24, gy - 28, gw + 48, gh + 56, 6);
  for (const s of [gy - 14, gy + gh + 14]) for (const q of [gx + 2, gx + gw - 2]) rivet(g, q, s, 7);
}

function tap(g: Pen): void {
  const { x, y } = TAP;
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
  private readonly front = new Still();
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
    const work = k.mode === 'work';
    const want = k.mode === 'idle' ? 0 : Math.max(0, Math.min(1, k.done));
    this.level = still || this.level < 0 ? want : this.level + (want - this.level) * Math.min(1, dt * 4);
    const where = `${at.k}|${at.ux}|${at.uy}`;
    const out = k.out ?? FAIR;
    this.back.lay(g, `${where}|${out.hours}${out.snow}${k.alone ? 1 : 0}`, (p) => {
      wall(p, at.uy - 10, at.uy + at.h / at.k);
      pane(p, 60, 150, 160, 220, out);
      if (k.alone) return;
      shelf(p, BREW_SHELF.x, BREW_SHELF.y, BREW_SHELF.w, 12);
      p.save();
      p.translate(SET.x, SET.y);
      p.scale(SET.s, SET.s);
      kettle(p);
      p.restore();
      pipe(p);
    });
    // The kettle: its fire, its steam, its own glass that runs empty.
    if (!k.alone) this.kettleLife(g, k, work, t);

    // The doll behind the vat, the paddle going round in the drink.
    const a = work && t ? t * 2.1 : 2.5;
    const dip: [number, number] = [VAT.x + 26 + Math.cos(a) * 92, VAT.top + 4 + Math.sin(a) * 15];
    const grip: [number, number] = [dip[0] * 0.5 + 190, dip[1] - 132];
    g.save();
    g.translate(-4, -26);
    workDoll(g, k.brewer, k.mode === 'ready' ? 'glad' : 'busy', t, [grip[0] + 4, grip[1] + 26]);
    g.restore();
    rim(g);
    if (k.mode !== 'idle') this.drink(g, k, t, a);
    const s = new Path2D(`M${dip[0]} ${dip[1]} L${grip[0] + (grip[0] - dip[0]) * 0.2} ${grip[1] + (grip[1] - dip[1]) * 0.2}`);
    ink(g, s, null, 28);
    ink(g, s, null, 17, '#b58a66');
    if (k.mode !== 'idle') ink(g, ell(dip[0], dip[1] + 3, 30, 9), null, 4, 'rgba(255,255,255,.6)');
    fist(g, k.brewer, grip[0], grip[1]);
    if (work) this.stream(g, k.drink, t);

    this.front.lay(g, where, (p) => {
      vat(p);
      tap(p);
    });
    const { x, y, w, h } = GLASS;
    column(g, x, y, w, h, 0.94 * this.level, k.drink, t, this.level > 0.02);
    for (let i = 1; i < 4; i++) ink(g, shape(`M${x + 5} ${y + h - h * 0.94 * (i / 4)} H${x + 28}`), null, 5, 'rgba(60,44,36,.6)');
    if (k.mode === 'ready') {
      g.strokeStyle = '#5fe04a';
      g.lineWidth = 9;
      g.stroke(rbox(x - 30, y - 34, w + 60, h + 68, 40));
      this.mug(g, k.drink, t);
    }
    if (k.mode !== 'idle') steam(g, VAT.x + 40, VAT.top - 30, 260, work ? 0.75 : 0.4, t);
  }

  private kettleLife(g: Pen, k: BrewLook, work: boolean, t: number): void {
    g.save();
    g.translate(SET.x, SET.y);
    g.scale(SET.s, SET.s);
    fire(g, KET.x, 1070, 190, work ? 1 : 0, t);
    const kx = KET.x + 92;
    brass(g, rbox(kx - 11, 548, 62, 26, 8), kx - 11, 548, 62, 26, 5);
    brass(g, rbox(kx - 11, 712, 62, 26, 8), kx - 11, 712, 62, 26, 5);
    column(g, kx, 568, 40, 150, k.mode === 'idle' ? 0 : 0.9 * (1 - this.level), k.drink, t, false);
    if (work) steam(g, KET.x + 110, KET.y - 190, 90, 0.7, t);
    g.restore();
  }
  /** The drink in the vat: its colour, islands of foam that turn with the paddle, bubbles that rise and burst. */
  private drink(g: Pen, k: BrewLook, t: number, a: number): void {
    const { x, top, r } = VAT;
    const tone = drinkTones(k.drink);
    const pool = ell(x, top + 4, r - 23, 35);
    ink(g, pool, ramp(g, 0, top - 30, 0, top + 40, [[0, tone.light], [1, tone.mid]]), 0);
    inside(g, pool, () => {
      const seed = dice(5);
      const full = k.mode === 'ready';
      for (let i = 0; i < (full ? 26 : 12); i++) {
        const q = seed() * 6.28 + a * 0.4;
        const d = 0.35 + seed() * 0.62;
        const z = (full ? 34 : 17) + seed() * 20;
        g.fillStyle = i % 3 ? '#fbf6ea' : '#e9e0cd';
        g.fill(ell(x + Math.cos(q) * (r - 40) * d, top + 5 + Math.sin(q) * 28 * d, z, z * 0.32));
      }
      if (t) for (let i = 0; i < 9; i++) {
        const v = (t * 0.8 + i * 0.23) % 1;
        const n = Math.floor(t * 0.8 + i * 0.23);
        const q = i * 2.3 + n * 1.7;
        ink(g, ell(x + Math.cos(q) * (r - 60) * 0.85, top + 4 + Math.sin(q) * 22, 15 * v, 10 * v), v > 0.8 ? null : 'rgba(255,255,255,.5)', 3, `rgba(255,255,255,${(0.9 * (1 - v * 0.7)).toFixed(2)})`);
      }
    });
    ink(g, pool, null, 5);
  }
  /** What runs out of the spout into the vat. */
  private stream(g: Pen, drink: string, t: number): void {
    const tone = drinkTones(drink);
    const y1 = VAT.top + 8;
    const wob = t ? Math.sin(t * 11) * 1.6 : 0;
    const p = shape(`M${SPOUT.x - 11} ${SPOUT.y + 10} C${SPOUT.x - 9} ${SPOUT.y + 40} ${SPOUT.x - 8 + wob} ${y1 - 30} ${SPOUT.x - 9} ${y1} H${SPOUT.x + 9} C${SPOUT.x + 8 + wob} ${y1 - 30} ${SPOUT.x + 9} ${SPOUT.y + 40} ${SPOUT.x + 11} ${SPOUT.y + 10} Z`);
    ink(g, p, tone.mid, 4.5);
    ink(g, shape(`M${SPOUT.x - 4} ${SPOUT.y + 14} V${y1 - 6}`), null, 5, tone.light);
    for (let i = 0; i < 3; i++) {
      const v = t ? (t * 1.6 + i / 3) % 1 : 0.4;
      ink(g, ell(SPOUT.x, y1 + 2, 14 + 34 * v, 5 + 8 * v), null, 4, `rgba(255,255,255,${(0.8 * (1 - v)).toFixed(2)})`);
    }
  }
  /** Ready: a full mug under the tap. */
  private mug(g: Pen, drink: string, t: number): void {
    const [x, foot] = [TAP.x, 1098];
    const tone = drinkTones(drink);
    const ear = new Path2D(`M${x + 50} ${foot - 92} C${x + 112} ${foot - 104} ${x + 112} ${foot - 16} ${x + 50} ${foot - 28}`);
    ink(g, ear, null, 28);
    ink(g, ear, null, 15, '#c5c8d6');
    ink(g, shape(`M${x - 54} ${foot - 112} H${x + 54} L${x + 49} ${foot} H${x - 49} Z`), ramp(g, x - 54, 0, x + 54, 0, [[0, tone.mid], [0.35, tone.light], [1, tone.deep]]), 6);
    ink(g, rbox(x - 38, foot - 94, 11, 72, 5), 'rgba(255,255,255,.55)', 0);
    const wob = t ? Math.sin(t * 2) : 0;
    ink(g, shape(`M${x - 60} ${foot - 106} C${x - 72} ${foot - 138} ${x - 34} ${foot - 148 - wob} ${x - 14} ${foot - 138} C${x} ${foot - 154 + wob} ${x + 34} ${foot - 148} ${x + 36} ${foot - 134} C${x + 70} ${foot - 136} ${x + 72} ${foot - 106} ${x + 58} ${foot - 104} Z`), '#fbf7ec', 6);
  }
}
