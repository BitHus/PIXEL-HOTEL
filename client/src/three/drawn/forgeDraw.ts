// THE FORGE, close by (24 Dec): the smith's own doll at the anvil, coals under a stone hood. For the head of the forge panel. LOOK ONLY.
import { fist, workDoll, type Worker } from './doll.ts';
import { dice, ell, ink, inside, ramp, rbox, shape, sheet, Still, wood, type Pen } from './ink.ts';
import { bricks, wall } from './kitchen.ts';
import type { Place, Seen } from './place.ts';

export const FORGE_HEAD: Seen = { mid: 420, wide: 720, top: 150, foot: 1096 };

function hood(g: Pen): void {
  const back = rbox(430, 560, 380, 516, 8);
  bricks(g, back, 424, 556, 392, 524, 61);
  ink(g, shape('M452 300 L500 120 H740 L788 300 V352 H452 Z'), ramp(g, 452, 0, 788, 0, [[0, '#8a8b93'], [0.3, '#6a6b73'], [1, '#3b3b42']]), 6);
  ink(g, rbox(440, 336, 360, 34, 8), ramp(g, 0, 336, 0, 370, [[0, '#8a8b93'], [1, '#45464d']]), 6);
  for (const x of [452, 758]) ink(g, rbox(x, 366, 30, 200, 4), '#55565e', 6);
  ink(g, rbox(482, 366, 276, 200, 0), '#2a2120', 5);
  ink(g, rbox(420, 550, 400, 44, 9), ramp(g, 0, 550, 0, 594, [[0, '#a49d94'], [1, '#6f6963']]), 6);
}
function coals(g: Pen, t: number): void {
  const r = dice(8);
  for (let i = 0; i < 22; i++) {
    const [x, y] = [496 + r() * 248, 552 - r() * 34];
    const hot = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.9);
    ink(g, ell(x, y, 21, 16), hot > 0.55 ? '#e8743a' : hot > 0.25 ? '#a83e2a' : '#4b2c2a', 4);
    if (hot > 0.72) ink(g, ell(x - 4, y - 4, 7, 5), '#f7c06a', 0);
  }
}
function anvil(g: Pen): void {
  g.fillStyle = 'rgba(36,28,26,.36)';
  g.fill(rbox(140, 1050, 420, 46, 22));
  const log = shape('M212 850 H492 L508 1076 H196 Z');
  inside(g, log, () => {
    wood(g, 190, 846, 330, 236, '#8c664b', 43, true);
    g.fillStyle = ramp(g, 196, 0, 508, 0, [[0, 'rgba(255,240,222,.22)'], [0.5, 'rgba(30,18,12,0)'], [1, 'rgba(30,18,12,.5)']]);
    g.fillRect(190, 846, 330, 236);
  });
  ink(g, log, null, 6);
  ink(g, rbox(200, 912, 304, 30, 6), ramp(g, 200, 0, 504, 0, [[0, '#8a8b93'], [1, '#3b3b42']]), 5);
  const iron = shape('M250 850 V812 C300 800 306 770 300 742 H186 C150 738 118 716 100 690 H540 V742 H412 C406 770 412 800 462 812 V850 Z');
  ink(g, iron, ramp(g, 0, 690, 0, 850, [[0, '#a5a7b0'], [0.16, '#7b7c85'], [0.5, '#5b5c64'], [1, '#3a3a41']]), 0);
  inside(g, iron, () => {
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fillRect(96, 690, 450, 9);
  });
  ink(g, iron, null, 7);
}

export class ForgeDrawing {
  private readonly back = new Still();
  private readonly front = new Still();
  constructor(readonly canvas: HTMLCanvasElement) {}
  draw(smith: Worker, at: Place, now: number, still = false): void {
    const t = still ? 0 : (now / 1000) % 1000;
    const g = sheet(this.canvas, at.w, at.h, at.w / at.k);
    g.translate(-at.ux, -at.uy);
    const where = `${at.k}|${at.ux}|${at.uy}`;
    this.back.lay(g, where, (p) => {
      wall(p, at.uy - 10, at.uy + at.h / at.k);
      hood(p);
    });
    coals(g, t);
    // The hammer: lifted slowly, down in one go, once every second and a half.
    const v = (t / 1.5) % 1;
    const up = still ? 0.3 : v < 0.7 ? Math.sin((v / 0.7) * Math.PI * 0.5) : Math.max(0, 1 - (v - 0.7) / 0.09);
    const hit = !still && v > 0.79 && v < 0.93;
    const grip: [number, number] = [366, 590 - up * 120];
    g.save();
    g.translate(-30, 120);
    workDoll(g, smith, 'busy', t, [grip[0] + 30, grip[1] - 120]);
    g.restore();
    this.front.lay(g, where, anvil);
    ink(g, rbox(330, 668, 170, 24, 6), ramp(g, 330, 0, 500, 0, [[0, '#a83e2a'], [0.5, '#f0a03c'], [1, '#e8743a']]), 5);
    g.save();
    g.translate(grip[0], grip[1]);
    g.rotate(0.18 - up * 0.75);
    ink(g, rbox(-16, -11, 118, 22, 9), '#b58a66', 5);
    ink(g, rbox(78, -46, 54, 94, 10), ramp(g, 78, 0, 132, 0, [[0, '#a5a7b0'], [1, '#50515a']]), 6);
    g.restore();
    fist(g, smith, grip[0], grip[1]);
    if (hit) for (let i = 0; i < 6; i++) {
      const a = -0.35 - i * 0.48;
      const d = 34 + (v - 0.79) * 620;
      ink(g, ell(436 + Math.cos(a) * d, 664 + Math.sin(a) * d * 0.7, 7), '#f7c06a', 3, '#8a3a1c');
    }
  }
}
