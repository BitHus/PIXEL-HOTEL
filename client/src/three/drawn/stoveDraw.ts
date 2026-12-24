// THE STOVE, close by (24 Dec, sheet v3-kok): red bricks with the fire in their mouth, an iron slab, the pan with two handles, and the meter in the
// masonry itself: a round dial. Used twice: in the stove's panel while a batch cooks (the dial = how far it is), and while you stir the pan
// (tavern/stir3d.ts: the dial = how far the spoon went round, let go in the green). LOOK ONLY: every rule and time comes from outside.
import { dice, ell, ink, inside, mix, ramp, rbox, rivet, shape, sheet, Still, type Pen } from './ink.ts';
import type { Place } from './place.ts';
import { FAIR, type Outside } from './sky.ts';
import { fist, workDoll, type Worker } from './doll.ts';
import { bricks, dialFace, fire, hearth, jar, pane, shelf, steam, wall } from './kitchen.ts';

export interface StoveLook {
  /** The dish and what is in it (colours). */
  dish: string;
  bits: readonly string[];
  /** 'idle' = an empty pan, 'work' = cooking, 'ready' = to collect, 'stir' = the hand is on the spoon. */
  mode: 'idle' | 'work' | 'ready' | 'stir';
  /** Cooking: how far, 0..1. */
  done: number;
  /** Stirring: degrees on the dial, its green part, and how it stands. */
  turn: number;
  green: readonly [number, number];
  tone: 'plain' | 'good' | 'over';
  cook: Worker;
  out?: Outside;
}
/** What must be seen: from the cook's head to the foot of the bricks. */
export const STOVE_VIEW = { mid: 512, wide: 860, top: 96, foot: 1090 } as const;

const PAN = { x: 540, y: 440, rx: 214, ry: 46 };

function room(g: Pen, top: number, bottom: number, out: Outside): void {
  wall(g, top, bottom);
  pane(g, 74, 96, 170, 236, out);
  shelf(g, 640, 250, 330, 7);
  jar(g, 706, 250, 84, 100, '#9a5a44');
  jar(g, 800, 250, 70, 76, '#d9d1c2');
  jar(g, 896, 250, 92, 112, '#6c7f74');
}

/** Bricks, slab, and all that stands still. */
function masonry(g: Pen): void {
  g.fillStyle = 'rgba(36,28,26,.36)';
  g.fill(rbox(118, 1046, 800, 50, 24));
  const box = shape('M176 632 H848 L880 1076 H144 Z');
  bricks(g, box, 140, 626, 750, 456, 31);
  hearth(g, 512, 1074, 270, 132);
  const slab = shape('M150 566 H874 L908 612 V646 C908 654 904 658 896 658 H128 C120 658 116 654 116 646 V612 Z');
  ink(g, slab, ramp(g, 0, 566, 0, 658, [[0, '#7b7c82'], [0.46, '#65666d'], [0.5, '#4b4b52'], [1, '#36363c']]), 0);
  inside(g, slab, () => {
    g.fillStyle = 'rgba(255,255,255,.26)';
    g.fillRect(110, 610, 810, 5);
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.fill(shape('M190 566 H420 L380 612 H140 Z'));
  });
  ink(g, slab, null, 6);
  for (const x of [156, 868]) rivet(g, x, 636, 10, true);
  // The warm ring the pan stands on.
  ink(g, ell(PAN.x, 588, 186, 19), '#3a3a40', 4, '#1f1e22');
}

function pan(g: Pen, k: StoveLook, t: number, spoon: number): void {
  const { x, y, rx, ry } = PAN;
  // Handles behind the rim, then the body.
  for (const s of [-1, 1]) {
    const h = new Path2D(`M${x + s * (rx - 8)} ${y + 22} C${x + s * (rx + 62)} ${y - 6} ${x + s * (rx + 66)} ${y + 62} ${x + s * (rx - 14)} ${y + 56}`);
    ink(g, h, null, 34);
    ink(g, h, null, 22, '#4c4c53');
    ink(g, h, null, 6, '#74757c');
  }
  const body = shape(`M${x - rx} ${y} C${x - rx} ${y + 76} ${x - rx * 0.84} ${y + 146} ${x - rx * 0.7} ${y + 146} H${x + rx * 0.7} C${x + rx * 0.84} ${y + 146} ${x + rx} ${y + 76} ${x + rx} ${y} Z`);
  ink(g, body, ramp(g, x - rx, 0, x + rx, 0, [[0, '#46464d'], [0.2, '#6d6e76'], [0.36, '#54545b'], [0.75, '#38383e'], [1, '#2a2a2f']]), 0);
  inside(g, body, () => {
    g.fillStyle = ramp(g, 0, y + 90, 0, y + 146, [[0, 'rgba(18,14,14,0)'], [1, 'rgba(18,14,14,.55)']]);
    g.fillRect(x - rx, y + 80, rx * 2, 70);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fill(shape(`M${x - rx * 0.78} ${y + 44} C${x - rx * 0.8} ${y + 80} ${x - rx * 0.7} ${y + 112} ${x - rx * 0.62} ${y + 124} L${x - rx * 0.52} ${y + 122} C${x - rx * 0.6} ${y + 96} ${x - rx * 0.64} ${y + 70} ${x - rx * 0.62} ${y + 50} Z`));
  });
  ink(g, body, null, 7);
  ink(g, ell(x, y, rx, ry), '#7d7e86', 7);
  const pot = ell(x, y + 3, rx - 17, ry - 12);
  ink(g, pot, '#2c2a2d', 0);
  inside(g, pot, () => {
    if (k.mode === 'idle') return;
    // The dish: its own colour, the crops in it, and a lighter track behind the spoon.
    const sy = y + 10;
    ink(g, ell(x, sy, rx - 22, ry - 14), ramp(g, 0, y - 30, 0, y + 46, [[0, mix(k.dish, '#ffffff', 0.16)], [1, mix(k.dish, '#3a1a0c', 0.22)]]), 0);
    if (k.mode === 'stir') {
      g.strokeStyle = mix(k.dish, '#ffffff', 0.42);
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.beginPath();
      g.ellipse(x, sy, rx * 0.58, ry * 0.46, 0, spoon - 2.4, spoon - 0.25);
      g.stroke();
    }
    const r = dice(9);
    const slow = k.mode === 'stir' ? spoon * 0.72 : Math.sin(t * 0.6) * 0.12;
    for (let i = 0; i < 13; i++) {
      const [a, d, tone] = [r() * 6.28 + slow, 0.24 + r() * 0.62, k.bits[i % Math.max(1, k.bits.length)] ?? k.dish];
      const bx = x + Math.cos(a) * (rx - 44) * d;
      const by = sy + Math.sin(a) * (ry - 17) * d + (t ? Math.sin(t * 3 + i) * 1.6 : 0);
      ink(g, rbox(bx - 17, by - 10, 34, 20, 9), ramp(g, 0, by - 10, 0, by + 10, [[0, mix(tone, '#ffffff', 0.46)], [1, mix(tone, '#ffffff', 0.08)]]), 3.5, mix(tone, '#2a1208', 0.6));
    }
    // It simmers.
    if (t) for (let i = 0; i < 6; i++) {
      const v = (t * 0.9 + i * 0.29) % 1;
      const a = i * 2.3 + Math.floor(t * 0.9 + i * 0.29) * 1.7;
      ink(g, ell(x + Math.cos(a) * (rx - 60) * 0.8, sy + Math.sin(a) * (ry - 20) * 0.8, 9 * v, 6 * v), null, 2.5, `rgba(255,255,255,${(0.7 * (1 - v)).toFixed(2)})`);
    }
  });
  ink(g, pot, null, 5);
}

export class StoveDrawing {
  readonly canvas: HTMLCanvasElement;
  private readonly back = new Still();
  private readonly front = new Still();
  private last = 0;
  private hand = -120;
  private hot = 1;

  constructor(canvas: HTMLCanvasElement = document.createElement('canvas')) {
    this.canvas = canvas;
  }
  draw(k: StoveLook, at: Place, now: number, still = false): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const t = still ? 0 : (now / 1000) % 1000;
    const g = sheet(this.canvas, at.w, at.h, at.w / at.k);
    g.translate(-at.ux, -at.uy);
    const where = `${at.k}|${at.ux}|${at.uy}`;
    const out = k.out ?? FAIR;
    this.back.lay(g, `${where}|${out.hours}${out.snow}`, (p) => room(p, at.uy - 10, at.uy + at.h / at.k, out));
    const stir = k.mode === 'stir';
    const want = stir ? k.turn : -120 + 240 * Math.max(0, Math.min(1, k.done));
    this.hand = still || stir ? want : this.hand + (want - this.hand) * Math.min(1, dt * 6);
    this.hot += ((k.mode === 'idle' ? 0.12 : k.mode === 'ready' ? 0.35 : stir ? 1.15 : 1) - this.hot) * Math.min(1, dt * 4);
    // The spoon goes round with the hand; at rest it leans in the pan.
    const a = stir ? (k.turn / 360) * Math.PI * 2 * 1.25 + 2.4 : 2.4 + (t ? Math.sin(t * 0.6) * 0.12 : 0);
    const dip: [number, number] = [PAN.x + Math.cos(a) * PAN.rx * 0.56, PAN.y + 8 + Math.sin(a) * PAN.ry * 0.46];
    const grip: [number, number] = [dip[0] * 0.62 + 392 * 0.38 - 6, dip[1] - 128];
    workDoll(g, k.cook, k.mode === 'ready' || k.tone === 'good' ? 'glad' : k.tone === 'over' ? 'startled' : 'busy', t, grip);
    this.front.lay(g, where, masonry);
    fire(g, 512, 1070, 236, this.hot, t);
    pan(g, k, t, a);
    // The spoon stands in the dish, the fist round its top.
    const s = new Path2D(`M${dip[0]} ${dip[1]} L${grip[0] + (grip[0] - dip[0]) * 0.16} ${grip[1] + (grip[1] - dip[1]) * 0.16}`);
    ink(g, s, null, 25);
    ink(g, s, null, 15, '#b58a66');
    if (k.mode !== 'idle') ink(g, ell(dip[0], dip[1] + 3, 27, 8), null, 4, 'rgba(255,255,255,.55)');
    fist(g, k.cook, grip[0], grip[1]);
    if (k.mode !== 'idle') steam(g, PAN.x + 40, PAN.y - 26, 230, k.mode === 'ready' ? 0.55 : stir ? 1 : 0.8, t);
    const ready = k.mode === 'ready';
    dialFace(g, 512, 792, 116, stir
      ? { hand: this.hand, green: k.green, from: 0, to: 360, tone: k.tone }
      : { hand: this.hand, green: [84, 120], from: -120, to: 120, tone: ready ? 'good' : 'plain' });
  }
}

