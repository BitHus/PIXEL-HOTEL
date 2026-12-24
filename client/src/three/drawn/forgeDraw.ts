// THE SMITHY, close by (24 Dec, sheet Bladen/smid-v1.png): a cool grey stone forge with the heat meter in its own stones, your doll at the anvil and
// bellows. It waits, works for a moment after a press (heat, three strikes) and shows what was made. LOOK ONLY: the bar or tool is made at once.
import { workDoll, fist, type Worker } from './doll.ts';
import { brass, dice, ell, ink, inside, mix, ramp, rbox, rivet, shape, sheet, Still, wood, type Pen } from './ink.ts';
import { fire, hearth, plank } from './kitchen.ts';
import { pixelPic } from './pixelPic.ts';
import type { Place, Seen } from './place.ts';

export const FORGE_VIEW: Seen = { mid: 530, wide: 960, top: 30, foot: 780 };
/** How long the work shows, ms. */
export const FORGE_WORK_MS = 1700;
const FLOOR = 620;
const X = 610;
const INK = '#26262e';

export interface ForgeLook {
  smith: Worker;
  /** The picture of what was just made, and how long ago (ms); null = waiting. */
  made: string | null;
  since: number;
}

/** One dressed stone: cool grey, light on top. */
function stone(g: Pen, p: Path2D, y: number, h: number, tone: string): void {
  ink(g, p, ramp(g, 0, y, 0, y + h, [[0, mix(tone, '#ffffff', 0.24)], [0.2, tone], [1, mix(tone, '#26262e', 0.24)]]), 5, INK);
}
function room(g: Pen, left: number, right: number, top: number, bottom: number): void {
  const r = dice(31);
  g.fillStyle = '#7c7f89';
  g.fillRect(left, top, right - left, FLOOR - top);
  for (let row = Math.floor(top / 78); row * 78 < FLOOR; row++) for (let x = Math.floor(left / 150) * 150 - (row % 2) * 75; x < right; x += 150) {
    const p = rbox(x + 4, row * 78 + 4, 142, 70, 12);
    g.fillStyle = mix('#7c7f89', r() < 0.5 ? '#6c6f7a' : '#8e919b', r());
    g.fill(p);
    g.strokeStyle = 'rgba(38,38,46,.32)';
    g.lineWidth = 3;
    g.stroke(p);
  }
  for (let y = FLOOR, i = 0; y < bottom; y += 56, i++) wood(g, left, y, right - left, 56, '#93694c', 71 + i);
  g.fillStyle = ramp(g, 0, FLOOR, 0, FLOOR + 40, [[0, 'rgba(28,24,30,.5)'], [1, 'rgba(28,24,30,0)']]);
  g.fillRect(left, FLOOR, right - left, 40);
  plank(g, left - 20, 60, right - left + 40, 44, 13);
}
function forge(g: Pen): void {
  const r = dice(12);
  const tone = (): string => mix('#8b8e98', r() < 0.5 ? '#777a85' : '#a0a3ad', r());
  const body = shape(`M${X - 226} ${FLOOR + 6} V260 C${X - 226} 60 ${X - 120} 8 ${X} 8 C${X + 120} 8 ${X + 226} 60 ${X + 226} 260 V${FLOOR + 6} Z`);
  ink(g, body, '#6d707b', 0);
  inside(g, body, () => {
    for (let row = 0; row < 9; row++) for (let i = -1; i < 5; i++) {
      const y = 262 + row * 62;
      if (y < FLOOR + 10) stone(g, rbox(X - 230 + i * 118 + (row % 2) * 58, y, 114, 58, 11), y, 58, tone());
    }
    // The arch stones round the meter.
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (i / 9);
      const b = Math.PI * ((i + 1) / 9);
      const at = (q: number, m: number): string => `${X - Math.cos(q) * m * 0.93} ${260 - Math.sin(q) * m}`;
      stone(g, shape(`M${at(a, 160)} L${at(a, 262)} L${at(b, 262)} L${at(b, 160)} Z`), 0, 262, tone());
    }
  });
  ink(g, body, null, 6, INK);
}
/** The half round meter in the stones: cool at the left, hot at the right. */
function meter(g: Pen, heat: number): void {
  const y = 250;
  const half = (m: number): Path2D => shape(`M${X - m} ${y} A${m} ${m} 0 0 1 ${X + m} ${y} V${y + 20} H${X - m} Z`);
  ink(g, half(158), ramp(g, X - 158, 0, X + 158, 0, [[0, '#c3c6ce'], [0.5, '#8d909a'], [1, '#5c5f69']]), 6, INK);
  ink(g, half(138), '#ffffff', 4, INK);
  g.lineWidth = 42;
  g.lineCap = 'butt';
  for (const [a, b, c] of [[1, 1.34, '#5fae4c'], [1.34, 1.67, '#f0c04a'], [1.67, 2, '#d8503a']] as const) {
    g.strokeStyle = c;
    g.beginPath();
    g.arc(X, y, 110, Math.PI * a, Math.PI * b);
    g.stroke();
  }
  g.save();
  g.translate(X, y);
  g.rotate(Math.PI * (heat - 0.5));
  ink(g, shape('M-11 0 L-4 -118 H4 L11 0 Z'), '#33343c', 4, INK);
  g.restore();
  ink(g, ell(X, y, 21), ramp(g, X - 20, 0, X + 20, 0, [[0, '#7b7e88'], [1, '#33343c']]), 5, INK);
}
function bellows(g: Pen, squeeze: number): void {
  g.save();
  g.translate(850, FLOOR + 18);
  g.scale(0.78, 0.78);
  plank(g, -34, -14, 220, 30, 3);
  const top = -170 + squeeze * 56;
  const skin = shape(`M-20 -58 L176 ${top} V-14 H-20 Z`);
  ink(g, skin, '#8e2f36', 0);
  inside(g, skin, () => { for (let i = 0; i < 6; i++) ink(g, shape(`M-30 ${-52 + i * 8} L190 ${top + 18 + i * (-top / 6)}`), null, 7, i % 2 ? '#b8444a' : '#5c1d26'); });
  ink(g, skin, null, 6, INK);
  g.save();
  g.translate(-20, -58);
  g.rotate(Math.atan2(top + 58, 196));
  plank(g, -8, -20, 224, 26, 8);
  g.restore();
  // Its spout ends in the stones of the forge.
  ink(g, shape('M-20 -52 L-74 -40 V-22 L-20 -16 Z'), ramp(g, 0, -52, 0, -16, [[0, '#a7aab4'], [1, '#50535d']]), 5, INK);
  brass(g, rbox(-30, -66, 26, 60, 6), -30, -66, 26, 60, 5);
  g.restore();
}
function anvil(g: Pen): void {
  g.fillStyle = 'rgba(28,24,30,.4)';
  g.fill(ell(560, 764, 190, 18));
  for (let i = 0; i < 3; i++) stone(g, rbox(400 + i * 107, 708, 104, 54, 10), 708, 54, ['#8b8e98', '#7d808b', '#8b8e98'][i]!);
  const p = shape('M430 712 V690 C430 676 446 672 462 670 C498 664 506 636 496 606 H424 C390 602 366 584 352 556 H724 V596 C680 598 640 606 632 622 C626 644 634 664 660 670 C678 672 692 678 692 692 V712 Z');
  ink(g, p, ramp(g, 0, 556, 0, 712, [[0, '#a9acb6'], [0.2, '#7a7d88'], [0.5, '#5c5f6a'], [1, '#3f414b']]), 0);
  inside(g, p, () => {
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(350, 556, 376, 9);
  });
  ink(g, p, null, 7, INK);
}
function smith(g: Pen, who: Worker, glad: boolean, t: number, hand: readonly [number, number]): void {
  for (const x of [176, 262]) {
    ink(g, rbox(x, 640, 62, 92, 12), '#4f4a52', 6, '#2c2326');
    ink(g, shape(`M${x - 6} 764 V732 C${x - 6} 720 ${x + 6} 716 ${x + 20} 716 H${x + 50} C${x + 76} 720 ${x + 86} 742 ${x + 84} 764 Z`), '#6b4434', 6, '#2c2326');
  }
  g.save();
  g.translate(-18, 66);
  workDoll(g, who, glad ? 'glad' : 'busy', t, [hand[0] + 18, hand[1] - 66], '#7a5238');
  g.restore();
  ink(g, shape('M168 662 C200 672 290 672 324 662 L334 712 C290 722 200 722 158 712 Z'), '#7a5238', 5, '#3a2418');
}

export class ForgeDrawing {
  private readonly back = new Still();
  private readonly front = new Still();
  constructor(readonly canvas: HTMLCanvasElement) {}
  draw(k: ForgeLook, at: Place, now: number, still = false): void {
    const t = still ? 0 : (now / 1000) % 1000;
    const g = sheet(this.canvas, at.w, at.h, at.w / at.k);
    g.translate(-at.ux, -at.uy);
    const where = `${at.k}|${at.ux}|${at.uy}|${at.w}`;
    const v = k.made === null ? -1 : still ? 2 : k.since / FORGE_WORK_MS;
    const work = v >= 0 && v < 1;
    const ready = v >= 1;
    // Heat first (a third of the time), then three strikes.
    const heat = work ? Math.min(1, v / 0.34) : 0;
    const strike = work && v > 0.34 ? ((v - 0.34) / 0.22) % 1 : -1;
    this.back.lay(g, where, (p) => {
      room(p, at.ux - 10, at.ux + at.w / at.k + 10, at.uy - 10, at.uy + at.h / at.k + 10);
      forge(p);
      hearth(p, X, 494, 236, 176);
    });
    meter(g, 0.14 + 0.72 * (work ? heat : ready ? Math.max(0, 1 - (v - 1) * 1.6) : 0) + (t ? Math.sin(t * 2.3) * 0.008 : 0));
    fire(g, X, 494, 236, 0.5 + 0.5 * heat, t);
    bellows(g, work ? 0.5 + 0.5 * Math.sin(v * 22) : t ? 0.2 + 0.2 * Math.sin(t * 1.4) : 0.2);
    const up = strike < 0 ? (ready ? 0 : 0.42) : strike < 0.62 ? Math.sin((strike / 0.62) * Math.PI * 0.5) : Math.max(0, 1 - (strike - 0.62) / 0.12);
    const hit = strike > 0.72;
    const grip: [number, number] = ready ? [372, 470] : [404, 500 - up * 150];
    smith(g, k.smith, ready, t, grip);
    this.front.lay(g, where, anvil);
    if (ready) pixelPic(g, k.made!, 574, 562, 150);
    else {
      const hot = mix('#767983', '#e8602c', work ? heat : 0);
      ink(g, rbox(474, 522, 178, 38, 7), ramp(g, 0, 522, 0, 560, [[0, mix(hot, '#ffffff', 0.4)], [0.35, hot], [1, mix(hot, '#26262e', 0.3)]]), 6, INK);
    }
    // The hammer.
    g.save();
    g.translate(grip[0], grip[1]);
    g.rotate(ready ? 0.5 : 0.24 - up * 1.05);
    ink(g, rbox(-26, -12, 152, 24, 10), '#a87850', 5, '#3a2418');
    ink(g, rbox(98, -54, 66, 100, 10), ramp(g, 98, 0, 164, 0, [[0, '#b4b7c0'], [1, '#5c5f6a']]), 6, INK);
    rivet(g, 131, -4, 7);
    g.restore();
    fist(g, k.smith, grip[0], grip[1]);
    if (hit) for (let i = 0; i < 7; i++) {
      const a = -0.3 - i * 0.42;
      const d = 44 + (strike - 0.72) * 360;
      ink(g, ell(556 + Math.cos(a) * d * 1.2, 520 + Math.sin(a) * d, 7), '#f7c06a', 3, '#8a3a1c');
    }
  }
}
