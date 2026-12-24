// THE DRAWN CLOSE LOOK (owner 24 Dec, sheet activity-ui: "I liked that earlier tap animation better"): a flat, calm cartoon with dark ink lines, drawn
// in code on a 2D canvas, never a picture file. This is the shared pen: ink outlines, turned brass, planks with grain, glass and drink. Used by the tap
// (tavern/pourDraw.ts) and the fishing box (game/fishDraw.ts). Sizes are in the drawing's own units (the sheets are 1024 wide). Look only.
export type Pen = CanvasRenderingContext2D;
export const INK = '#26150c';
const TAU = Math.PI * 2;

/** The metal of the sheet: a light streak left of the middle, a dark side, a warm edge. */
const BRASS: readonly (readonly [number, string])[] = [[0, '#8f5a0c'], [0.08, '#d39a1f'], [0.24, '#f5cb45'], [0.33, '#fff0a2'], [0.42, '#f3c43c'], [0.62, '#cf9119'], [0.82, '#a8680c'], [0.93, '#e2ab33'], [1, '#93590b']];

const cache = new Map<string, Path2D>();
/** An SVG path, made once. */
export function shape(d: string): Path2D {
  let p = cache.get(d);
  if (!p) cache.set(d, (p = new Path2D(d)));
  return p;
}
export function rbox(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}
export function ell(x: number, y: number, rx: number, ry = rx): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
  return p;
}

type Fill = string | CanvasGradient;
/** Fill and ink line. `w` = 0: no line. */
export function ink(g: Pen, p: Path2D, fill: Fill | null, w = 6, line = INK): void {
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (w <= 0) return;
  g.strokeStyle = line;
  g.lineWidth = w;
  g.lineJoin = g.lineCap = 'round';
  g.stroke(p);
}
export function ramp(g: Pen, x0: number, y0: number, x1: number, y1: number, stops: readonly (readonly [number, string])[]): CanvasGradient {
  const r = g.createLinearGradient(x0, y0, x1, y1);
  for (const [at, c] of stops) r.addColorStop(at, c);
  return r;
}
export const brassAcross = (g: Pen, x: number, w: number): CanvasGradient => ramp(g, x, 0, x + w, 0, BRASS);

/** Draws inside a shape only. */
export function inside(g: Pen, p: Path2D, make: () => void): void {
  g.save();
  g.clip(p);
  make();
  g.restore();
}

/** A brass piece: the turned metal, light along its top, shade along its foot, the ink line. */
export function brass(g: Pen, p: Path2D, x: number, y: number, w: number, h: number, line = 6): void {
  ink(g, p, brassAcross(g, x, w), 0);
  inside(g, p, () => {
    g.fillStyle = ramp(g, 0, y, 0, y + h, [[0, 'rgba(255,244,176,.75)'], [Math.min(0.3, 9 / h), 'rgba(255,244,176,0)'], [Math.max(0.55, 1 - 26 / h), 'rgba(110,58,4,0)'], [1, 'rgba(110,58,4,.6)']]);
    g.fillRect(x, y, w, h);
    // A rolled edge: light along the top left, shade along the foot.
    const e = Math.min(4.5, line * 0.8);
    g.translate(-e, -e);
    ink(g, p, null, line * 1.5, 'rgba(92,46,6,.42)');
    g.translate(e * 2, e * 2);
    ink(g, p, null, line * 1.5, 'rgba(255,248,206,.6)');
  });
  ink(g, p, null, line);
}
export function rivet(g: Pen, x: number, y: number, r: number, steel = false): void {
  const c = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  for (const [a, k] of steel ? [[0, '#d5d2cc'], [0.5, '#8b8782'], [1, '#4b4744']] as const : [[0, '#fff6b8'], [0.45, '#f2c63f'], [1, '#a4660c']] as const) c.addColorStop(a, k);
  ink(g, ell(x, y, r), c, 3.5);
}

/** The same numbers each time (no Math.random). */
export function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** Wood: a warm board with long soft grain. `down` = the grain runs down. */
export function wood(g: Pen, x: number, y: number, w: number, h: number, tone: string, seed: number, down = false): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = tone;
  g.fillRect(x, y, w, h);
  const r = dice(seed * 7919 + 11);
  const [len, wide] = down ? [h, w] : [w, h];
  const n = Math.max(3, Math.round((wide * len) / 2600));
  for (let i = 0; i < n; i++) {
    const at = r() * wide;
    const from = r() * len * 1.1 - len * 0.1;
    const to = from + Math.min(len, 60 + r() * 170);
    const amp = 0.6 + r() * 1.6;
    const f = r() * 6;
    g.strokeStyle = r() < 0.7 ? `rgba(52,34,24,${0.08 + r() * 0.13})` : `rgba(240,220,200,${0.08 + r() * 0.12})`;
    g.lineWidth = 1.5 + r() * 2;
    g.lineCap = 'round';
    g.beginPath();
    for (let k = 0; k <= 8; k++) {
      const a = from + ((to - from) * k) / 8;
      const b = at + Math.sin(f + k * 0.8) * amp;
      if (down) g.lineTo(x + b, y + a);
      else g.lineTo(x + a, y + b);
    }
    g.stroke();
  }
  g.restore();
}
/** Upright boards side by side, a dark seam and a light edge between them. */
export function boards(g: Pen, x: number, y: number, w: number, h: number, each: number, tone: string, seed: number): void {
  for (let i = 0; i * each < w; i++) {
    const bw = Math.min(each, w - i * each);
    wood(g, x + i * each, y, bw, h, tone, seed + i, true);
    g.fillStyle = 'rgba(40,26,18,.55)';
    g.fillRect(x + i * each, y, 4, h);
    g.fillStyle = 'rgba(240,220,200,.2)';
    g.fillRect(x + i * each + 4, y, 4, h);
  }
}

/** Mixes two #rrggbb colours. */
export function mix(a: string, b: string, k: number): string {
  const p = (c: string, i: number): number => Number.parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;
}
/** A drink with light behind it: its own colour, fuller, never dull. */
export function drinkTones(hex: string): { light: string; mid: string; deep: string } {
  const [r, g, b] = [0, 1, 2].map((i) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255) as [number, number, number];
  const top = Math.max(r, g, b, 0.01);
  const low = Math.min(r, g, b);
  const out = [r, g, b].map((v) => Math.max(0, Math.min(1, ((v - low * 0.45) / (top - low * 0.45 || 1)) * Math.max(0.78, top))));
  const mid = `#${out.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
  return { light: mix(mid, '#fff0a0', 0.35), mid, deep: mix(mid, '#5a1c04', 0.3) };
}

/** Bubbles rising in a column of drink or water; `t` in seconds. */
export function bubbles(g: Pen, x: number, y0: number, w: number, y1: number, t: number, seed: number, n: number, size: number, color = 'rgba(255,236,150,.8)'): void {
  const tall = y1 - y0;
  if (tall < size * 3) return;
  const r = dice(seed * 131 + 5);
  for (let i = 0; i < n; i++) {
    const [px, sp, ph, q] = [r(), 0.12 + r() * 0.2, r(), size * (0.45 + r() * 0.6)];
    const yy = y1 - ((ph + t * sp) % 1) * tall;
    if (yy - q < y0 + 3) continue;
    const xx = x + w * (0.12 + 0.76 * px) + Math.sin(t * 3 + i) * 2;
    g.fillStyle = color;
    g.fill(ell(xx, yy, q));
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.fill(ell(xx - q * 0.25, yy - q * 0.3, q * 0.35));
  }
}

/** A cloud of soft lumps with one line round the whole of it: foam. `lumps` = [x, y, radius]. */
export function cloud(g: Pen, lumps: readonly (readonly [number, number, number])[], light = '#fffaf0', tone = '#f7e6c4', line = '#a8743c', w = 5): void {
  const all = (grow: number): Path2D => {
    const p = new Path2D();
    for (const [x, y, r] of lumps) {
      p.moveTo(x + r + grow, y);
      p.arc(x, y, r + grow, 0, TAU);
    }
    return p;
  };
  g.fillStyle = line;
  g.fill(all(w), 'nonzero');
  g.fillStyle = tone;
  g.fill(all(0), 'nonzero');
  g.fillStyle = light;
  const p = new Path2D();
  for (const [x, y, r] of lumps) {
    p.moveTo(x - r * 0.1 + r * 0.8, y - r * 0.14);
    p.arc(x - r * 0.1, y - r * 0.14, r * 0.8, 0, TAU);
  }
  g.fill(p, 'nonzero');
  // A few open bubbles in it.
  lumps.forEach(([x, y, r], i) => {
    if (i % 4 === 1 && r > 11) ink(g, ell(x + r * 0.2, y + r * 0.1, r * 0.3, r * 0.27), '#fff', 2.5, mix(tone, line, 0.35));
  });
}

/** A canvas drawn in units, sharp on every screen: `units` across `cssW` px. Returns the pen, set up. */
export function sheet(c: HTMLCanvasElement, cssW: number, cssH: number, units: number): Pen {
  const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1));
  const [w, h] = [Math.round(cssW * dpr), Math.round(cssH * dpr)];
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext('2d')!;
  const k = w / units;
  g.setTransform(k, 0, 0, k, 0, 0);
  return g;
}
/** A still part, drawn once and laid down as a picture after that. */
export class Still {
  private c: HTMLCanvasElement | null = null;
  private key = '';
  lay(g: Pen, key: string, draw: (g: Pen) => void): void {
    const { width, height } = g.canvas;
    const k = `${key}|${width}x${height}`;
    if (!this.c || this.key !== k) {
      this.key = k;
      this.c ??= document.createElement('canvas');
      this.c.width = width;
      this.c.height = height;
      const p = this.c.getContext('2d')!;
      p.setTransform(g.getTransform());
      draw(p);
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.c, 0, 0);
    g.restore();
  }
}
