// The drawn kitchen (24 Dec, shapes from the sheet v3-kok, line and colour of activity-ui): the wall, bricks, fire, steam and the round dial that the
// stove (stoveDraw.ts) and the brewing corner (brewDraw.ts) share. Units: 1024 wide. Neutral light; only the fire itself is orange.
import { view, type Outside } from './sky.ts';
import { brass, dice, ell, ink, inside, mix, ramp, rbox, shape, wood, type Pen } from './ink.ts';

export const LINE = '#3b2a22';
export const [KL, KR] = [-900, 1924];
export const FLOOR = 1010;

/** The stone wall with its foot, and the flagstone floor. */
export function wall(g: Pen, top: number, bottom: number): void {
  g.fillStyle = ramp(g, 0, top, 0, FLOOR, [[0, '#b7b2ab'], [1, '#cbc6be']]);
  g.fillRect(KL, top, KR - KL, FLOOR - top);
  // A few stones show in the plaster, never a full pattern.
  const r = dice(17);
  for (let row = Math.floor(top / 92); row < 11; row++)
    for (let i = -8; i < 16; i++) {
      const w = 118 + r() * 60;
      const on = r();
      const x = i * 170 + (row % 2) * 84 + r() * 16;
      if (on > 0.4) continue;
      const p = rbox(x, row * 92 + 5, w, 82, 16);
      g.fillStyle = on < 0.2 ? 'rgba(120,112,106,.2)' : 'rgba(255,255,255,.16)';
      g.fill(p);
      g.strokeStyle = 'rgba(92,82,76,.28)';
      g.lineWidth = 3;
      g.stroke(p);
    }
  g.fillStyle = ramp(g, 0, FLOOR - 190, 0, FLOOR, [[0, 'rgba(60,50,46,0)'], [1, 'rgba(60,50,46,.26)']]);
  g.fillRect(KL, FLOOR - 190, KR - KL, 190);
  g.fillStyle = '#8b857d';
  g.fillRect(KL, FLOOR, KR - KL, Math.max(10, bottom - FLOOR + 10));
  const f = dice(29);
  for (let row = 0; FLOOR + row * 74 < bottom; row++) {
    const h = 74;
    for (let x = KL - f() * 120; x < KR; ) {
      const w = 170 + f() * 110;
      const p = rbox(x + 4, FLOOR + row * h + 4, w - 8, h - 8, 16);
      ink(g, p, mix('#9d978f', f() < 0.5 ? '#7f7972' : '#b3ada5', f() * 0.6), 3, 'rgba(66,58,54,.6)');
      x += w;
    }
  }
  g.fillStyle = ramp(g, 0, FLOOR, 0, FLOOR + 46, [[0, 'rgba(40,32,30,.45)'], [1, 'rgba(40,32,30,0)']]);
  g.fillRect(KL, FLOOR, KR - KL, 46);
}

export function plank(g: Pen, x: number, y: number, w: number, h: number, seed: number, tone = '#8c664b', down = false): void {
  const p = rbox(x, y, w, h, 7);
  inside(g, p, () => {
    wood(g, x, y, w, h, tone, seed, down);
    g.fillStyle = 'rgba(255,240,222,.36)';
    g.fillRect(x, y, down ? 7 : w, down ? h : 7);
    g.fillStyle = 'rgba(44,28,20,.3)';
    if (down) g.fillRect(x + w - 10, y, 10, h);
    else g.fillRect(x, y + h - 10, w, 10);
  });
  ink(g, p, null, 5, LINE);
}

/** A leaded window in a stone frame. */
export function pane(g: Pen, x: number, y: number, w: number, h: number, out: Outside): void {
  ink(g, rbox(x - 26, y - 26, w + 52, h + 46, 22), '#a49d94', 5, LINE);
  const p = rbox(x, y, w, h, 14);
  inside(g, p, () => {
    view(g, x, y, w, h, out);
    g.strokeStyle = '#574b45';
    g.lineWidth = 7;
    g.stroke(new Path2D(`M${x + w / 2} ${y} V${y + h} M${x} ${y + h * 0.36} H${x + w} M${x} ${y + h * 0.7} H${x + w}`));
  });
  ink(g, p, null, 5, LINE);
  plank(g, x - 40, y + h + 8, w + 80, 26, 5);
}
/** A shelf with its brackets; returns nothing, things stand on `y`. */
export function shelf(g: Pen, x: number, y: number, w: number, seed: number): void {
  g.fillStyle = 'rgba(60,50,46,.2)';
  g.fill(rbox(x + 8, y + 26, w, 26, 8));
  for (const b of [x + 26, x + w - 60]) ink(g, shape(`M${b} ${y + 26} H${b + 34} V${y + 50} L${b + 22} ${y + 76} H${b} Z`), '#6f4f3b', 5, LINE);
  plank(g, x, y, w, 32, seed);
}
export function jar(g: Pen, x: number, foot: number, w: number, h: number, tone: string, line = LINE): void {
  const y = foot - h;
  const dark = mix(tone, '#241814', 0.38);
  ink(g, shape(`M${x - w * 0.28} ${y + 14} C${x - w * 0.3} ${y + h * 0.3} ${x - w / 2} ${y + h * 0.26} ${x - w / 2} ${y + h * 0.55} C${x - w / 2} ${foot} ${x - w * 0.3} ${foot} ${x - w * 0.26} ${foot} H${x + w * 0.26} C${x + w * 0.3} ${foot} ${x + w / 2} ${foot} ${x + w / 2} ${y + h * 0.55} C${x + w / 2} ${y + h * 0.26} ${x + w * 0.3} ${y + h * 0.3} ${x + w * 0.28} ${y + 14} Z`), ramp(g, x - w / 2, 0, x + w / 2, 0, [[0, mix(tone, '#ffffff', 0.08)], [0.3, mix(tone, '#ffffff', 0.26)], [0.55, tone], [1, dark]]), 5, line);
  ink(g, rbox(x - w * 0.34, y, w * 0.68, 18, 8), mix(tone, '#ffffff', 0.14), 5, line);
}

/** Bricks inside a shape: courses with a shifted joint, every brick its own tone, light on its top edge. */
export function bricks(g: Pen, p: Path2D, x: number, y: number, w: number, h: number, seed: number): void {
  const r = dice(seed);
  inside(g, p, () => {
    g.fillStyle = '#5d3a34';
    g.fillRect(x, y, w, h);
    for (let row = 0; row * 50 < h; row++)
      for (let i = -1; i * 112 < w; i++) {
        const bx = x + i * 112 + (row % 2) * 56;
        const tone = mix('#8f4e46', r() < 0.5 ? '#743d38' : '#a7655a', r() * 0.7);
        const b = rbox(bx + 4, y + row * 50 + 4, 104, 42, 9);
        g.fillStyle = tone;
        g.fill(b);
        g.fillStyle = 'rgba(255,226,214,.2)';
        g.fill(rbox(bx + 9, y + row * 50 + 7, 92, 7, 4));
        g.fillStyle = 'rgba(44,18,16,.2)';
        g.fill(rbox(bx + 7, y + row * 50 + 35, 98, 10, 5));
      }
    g.fillStyle = ramp(g, x, 0, x + w, 0, [[0, 'rgba(255,240,230,.12)'], [0.35, 'rgba(255,240,230,0)'], [0.7, 'rgba(30,14,14,0)'], [1, 'rgba(30,14,14,.34)']]);
    g.fillRect(x, y, w, h);
    g.fillStyle = ramp(g, 0, y, 0, y + 40, [[0, 'rgba(24,12,12,.5)'], [1, 'rgba(24,12,12,0)']]);
    g.fillRect(x, y, w, 40);
  });
  ink(g, p, null, 6);
}
/** The mouth of the fire in the bricks: a stone arch and the dark behind it. `x` = middle, `foot` = its floor. */
export function hearth(g: Pen, x: number, foot: number, w: number, h: number): void {
  const arch = (e: number): string => `M${x - w / 2 - e} ${foot} V${foot - h * 0.5} C${x - w / 2 - e} ${foot - h - e * 1.3} ${x + w / 2 + e} ${foot - h - e * 1.3} ${x + w / 2 + e} ${foot - h * 0.5} V${foot} Z`;
  ink(g, shape(arch(24)), '#8b847c', 5, LINE);
  g.strokeStyle = 'rgba(50,40,36,.55)';
  g.lineWidth = 4;
  for (let i = 1; i < 6; i++) {
    const a = Math.PI * (i / 6);
    g.beginPath();
    g.moveTo(x - Math.cos(a) * (w / 2), foot - h * 0.5 - Math.sin(a) * h * 0.38);
    g.lineTo(x - Math.cos(a) * (w / 2 + 26), foot - h * 0.5 - Math.sin(a) * (h * 0.38 + 26));
    g.stroke();
  }
  ink(g, shape(arch(0)), ramp(g, 0, foot - h, 0, foot, [[0, '#1d1716'], [1, '#33241f']]), 5);
}
/** The fire on its logs, `hot` 0..1; `t` in seconds (0 = still). */
export function fire(g: Pen, x: number, foot: number, w: number, hot: number, t: number): void {
  for (const [dx, a] of [[-w * 0.2, 0.12], [w * 0.2, -0.12], [0, 0]] as const) {
    g.save();
    g.translate(x + dx, foot - 12);
    g.rotate(a);
    ink(g, rbox(-w * 0.26, -11, w * 0.52, 22, 10), '#5f4334', 4);
    g.restore();
  }
  if (hot <= 0.02) return;
  // Five tongues, each with its own height and sway; outline, red, orange, pale heart.
  const tongues = [[-0.33, 0.2, 0.13], [0.31, 0.24, 0.14], [-0.16, 0.34, 0.16], [0.15, 0.31, 0.15], [0, 0.42, 0.17]] as const;
  const lick = (k: number, e: number): Path2D => {
    const p = new Path2D();
    tongues.forEach(([dx, tall, half], i) => {
      const cx = x + dx * w;
      const b = half * w * k + e;
      const y0 = foot - 12;
      const top = y0 - tall * w * k * hot * (1 + 0.13 * Math.sin(t * 8 + i * 2.1)) - e * 2;
      const tip = cx + Math.sin(t * 5 + i * 1.7) * 7 - dx * w * 0.16;
      p.moveTo(cx - b * 0.6, y0 + e);
      p.bezierCurveTo(cx - b * 1.5, y0 - (y0 - top) * 0.34, cx - b * 0.2, y0 - (y0 - top) * 0.5, tip, top);
      p.bezierCurveTo(cx + b * 0.4, y0 - (y0 - top) * 0.62, cx + b * 1.5, y0 - (y0 - top) * 0.4, cx + b * 0.6, y0 + e);
      p.closePath();
    });
    return p;
  };
  for (const [tone, k, e] of [['#7d2c18', 1, 4.5], ['#d9622c', 1, 0], ['#f0a03c', 0.68, 0], ['#f8dc8c', 0.36, 0]] as const) {
    g.fillStyle = tone;
    g.fill(lick(k, e));
  }
}
/** Soft steam: a few white curls that rise and fade. */
export function steam(g: Pen, x: number, y: number, w: number, much: number, t: number): void {
  if (much <= 0.02) return;
  const n = 4;
  for (let i = 0; i < n; i++) {
    const v = (t * 0.32 + i / n) % 1;
    const px = x + (((i * 0.37) % 1) - 0.5) * w;
    const py = y - v * 190;
    g.globalAlpha = Math.sin(v * Math.PI) * 0.62 * much;
    g.strokeStyle = '#fbfbf8';
    g.lineCap = 'round';
    g.lineWidth = 13 + 8 * v;
    const s = 16 + 14 * v;
    g.beginPath();
    g.moveTo(px, py);
    g.bezierCurveTo(px - s, py - 26, px + s, py - 48, px + Math.sin(t * 1.3 + i) * 8, py - 78);
    g.stroke();
  }
  g.globalAlpha = 1;
}

export interface DialLook {
  /** Where the hand points and the green part, degrees clockwise from the top. */
  hand: number;
  green: readonly [number, number];
  /** The scale, from and to. */
  from: number;
  to: number;
  tone: 'plain' | 'good' | 'over';
}
const rad = (d: number): number => ((d - 90) * Math.PI) / 180;
/** The round dial in the masonry: brass rim, white face, a green part and one hand. */
export function dialFace(g: Pen, x: number, y: number, r: number, k: DialLook): void {
  g.fillStyle = 'rgba(24,12,12,.4)';
  g.fill(ell(x + 3, y + 12, r + 4));
  brass(g, ell(x, y, r), x - r, y - r, r * 2, r * 2, 6);
  const f = r * 0.83;
  ink(g, ell(x, y, f), '#f3f0e9', 4);
  const band = (a: number, b: number, tone: string, w: number): void => {
    g.strokeStyle = tone;
    g.lineWidth = w;
    g.lineCap = 'butt';
    g.beginPath();
    g.arc(x, y, f * 0.76, rad(a), rad(b));
    g.stroke();
  };
  band(k.from, k.to, '#c9c3b9', f * 0.24);
  band(k.green[0], k.green[1], '#2b6a2c', f * 0.3);
  band(k.green[0] + 2, k.green[1] - 2, k.tone === 'good' ? '#6fe04c' : '#4fb83c', f * 0.22);
  g.strokeStyle = '#6a5f58';
  g.lineWidth = 4;
  for (let i = 0; i <= 8; i++) {
    const a = rad(k.from + ((k.to - k.from) * i) / 8);
    g.beginPath();
    g.moveTo(x + Math.cos(a) * f * 0.9, y + Math.sin(a) * f * 0.9);
    g.lineTo(x + Math.cos(a) * f * 0.8, y + Math.sin(a) * f * 0.8);
    g.stroke();
  }
  g.save();
  g.translate(x, y);
  g.rotate(rad(k.hand) + Math.PI / 2);
  ink(g, shape(`M${-r * 0.075} ${r * 0.18} L${-r * 0.03} ${-f * 0.84} H${r * 0.03} L${r * 0.075} ${r * 0.18} Z`), k.tone === 'over' ? '#c93f3a' : '#a32c2c', 4);
  g.restore();
  ink(g, ell(x, y, r * 0.13), '#5a4a42', 4);
  if (k.tone !== 'plain') {
    g.strokeStyle = k.tone === 'good' ? '#5fe04a' : '#e4574a';
    g.lineWidth = 9;
    g.stroke(ell(x, y, r + 9));
  }
}
