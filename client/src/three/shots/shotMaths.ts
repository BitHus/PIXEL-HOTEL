// The pure sums behind model-shot (dev only): masks cut from a drawing or a render, how well two outlines overlap, and what colours a model has.

export interface Mask { x: number; y: number; w: number; h: number; /** w x h, 1 = inside. */ on: Uint8Array }

interface Pixels { data: ArrayLike<number>; width: number; height: number }
export function crop(on: Uint8Array, width: number, height: number, x0 = 0, x1 = width): Mask {
  let [l, r, t, b] = [x1, x0 - 1, height, -1];
  for (let y = 0; y < height; y++) for (let x = x0; x < x1; x++) if (on[y * width + x]) [l, r, t, b] = [Math.min(l, x), Math.max(r, x), Math.min(t, y), Math.max(b, y)];
  if (r < l) return { x: 0, y: 0, w: 1, h: 1, on: new Uint8Array(1) };
  const m: Mask = { x: l, y: t, w: r - l + 1, h: b - t + 1, on: new Uint8Array((r - l + 1) * (b - t + 1)) };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) m.on[y * m.w + x] = on[(y + t) * width + x + l]!;
  return m;
}

export function maskOf(c: HTMLCanvasElement, inside: (r: number, g: number, b: number) => boolean): Mask {
  const { data: d } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  const on = new Uint8Array(c.width * c.height);
  for (let i = 0; i < on.length; i++) on[i] = inside(d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!) ? 1 : 0;
  return crop(on, c.width, c.height);
}

/** A drawing on plain paper: the paper is what the edge colour reaches from outside (white things inside an outline stay in). */
export function cutOut(p: Pixels, count: number): Mask[] {
  const { data: d, width: w, height: h } = p;
  const edge: number[][] = [[], [], []];
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) for (let k = 0; k < 3; k++) edge[k]!.push(d[(y * w + x) * 4 + k]!);
  const paper = edge.map((e) => e.sort((a, b) => a - b)[e.length >> 1]!);
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = Math.max(...paper.map((q, k) => Math.abs(d[i * 4 + k]! - q))) > 42 ? 1 : 0;
  // The drawn floor line and its shadow join the feet: near the bottom a thin lying streak is paper.
  const all = crop(ink, w, h);
  const foot = all.y + all.h;
  const thin = Math.max(3, Math.round(all.h * 0.03));
  for (let x = 0; x < w; x++) {
    let run = 0;
    for (let y = Math.max(0, foot - Math.round(all.h * 0.08)); y <= foot; y++) {
      if (y < foot && ink[y * w + x]) run++;
      else {
        if (run <= thin && !ink[(y - run - 1) * w + x]) for (let k = 1; k <= run; k++) ink[(y - k) * w + x] = 0;
        run = 0;
      }
    }
  }
  const off = (i: number): boolean => ink[i] === 1;
  const on = new Uint8Array(w * h).fill(1);
  const todo: number[] = [];
  const reach = (i: number): void => {
    if (on[i] && !off(i)) {
      on[i] = 0;
      todo.push(i);
    }
  };
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) reach(y * w + x);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) reach(y * w + x);
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    if (i % w) reach(i - 1);
    if (i % w < w - 1) reach(i + 1);
    if (i >= w) reach(i - w);
    if (i < w * (h - 1)) reach(i + w);
  }
  // Views stand side by side with paper between them.
  const runs: { a: number; b: number; n: number }[] = [];
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < h; y++) n += on[y * w + x]!;
    const last = runs[runs.length - 1];
    if (n < 2) continue;
    if (last && last.b === x) {
      last.b = x + 1;
      last.n += n;
    } else runs.push({ a: x, b: x + 1, n });
  }
  return runs.sort((p1, p2) => p2.n - p1.n).slice(0, count).filter((r) => r.n > 60).sort((p1, p2) => p1.a - p2.a).map((r) => crop(on, w, h, r.a, r.b));
}
/** Holes seen through the thing (between legs and a rail) count as inside: only the outer outline is compared. */
export function solid(m: Mask): Mask {
  const [w, h] = [m.w + 2, m.h + 2];
  const out = new Uint8Array(w * h);
  const todo = [0];
  out[0] = 1;
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    const [x, y] = [i % w, Math.floor(i / w)];
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      const k = b * w + a;
      if (a < 0 || b < 0 || a >= w || b >= h || out[k] || (a > 0 && b > 0 && a <= m.w && b <= m.h && m.on[(b - 1) * m.w + a - 1])) continue;
      out[k] = 1;
      todo.push(k);
    }
  }
  return { ...m, on: m.on.map((_, i) => (out[(Math.floor(i / m.w) + 1) * w + (i % m.w) + 1] ? 0 : 1)) };
}
export async function sheetMasks(url: string, count: number): Promise<{ mask: Mask; img: HTMLCanvasElement }[]> {
  const i = new Image();
  i.src = url;
  await i.decode();
  const img = document.createElement('canvas');
  img.width = i.width;
  img.height = i.height;
  const g = img.getContext('2d')!;
  g.drawImage(i, 0, 0);
  return cutOut(g.getImageData(0, 0, i.width, i.height), count).map((mask) => ({ mask: solid(mask), img }));
}

const at = (m: Mask, u: number, v: number): number => (u < 0 || v < 0 || u >= m.w || v >= m.h ? 0 : m.on[Math.floor(v) * m.w + Math.floor(u)]!);
/**
 * How much two outlines share (1 = the same), both brought to one height and never stretched, at the best sideways place.
 * `dx` = where the second one starts, in heights from the first one's left edge. `mayFlip`: a side view may look the other way.
 */
export function iou(a: Mask, b: Mask, mayFlip: boolean): { iou: number; dx: number; flip: boolean } {
  const H = 160;
  const [ka, kb] = [a.h / H, b.h / H];
  const [wa, wb] = [a.w / ka, b.w / kb];
  let best = { iou: 0, dx: 0, flip: false };
  const reach = Math.ceil(Math.max(6, Math.abs(wa - wb) / 2 + 6));
  for (const flip of mayFlip ? [false, true] : [false])
    for (let s = -reach; s <= reach; s++) {
      const start = (wa - wb) / 2 + s;
      let both = 0;
      let any = 0;
      for (let y = 0; y < H; y++)
        for (let x = Math.floor(Math.min(0, start)); x < Math.max(wa, start + wb); x++) {
          const p = at(a, (x + 0.5) * ka, (y + 0.5) * ka);
          const u = x + 0.5 - start;
          const q = at(b, (flip ? wb - u : u) * kb, (y + 0.5) * kb);
          both += p & q;
          any += p | q;
        }
      if (both / any > best.iou) best = { iou: both / any, dx: start / H, flip };
    }
  return best;
}

/** The mask's edge as a line of 3 px, on a canvas 4 px wider and higher. */
export function outline(m: Mask, w: number, h: number, flip: boolean, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w + 4;
  c.height = h + 4;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  const on = (x: number, y: number): number => at(m, ((flip ? w - 1 - x : x) + 0.5) * (m.w / w), (y + 0.5) * (m.h / h));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && !(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) g.fillRect(x + 1, y + 1, 3, 3);
  return c;
}

/** Where only the first (blue) or only the second (magenta) outline has something. Same size as the first one drawn w x h; `pad` px free at each side. */
export function difference(a: Mask, b: Mask, w: number, h: number, fit: { dx: number; flip: boolean }, pad: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w + pad * 2;
  c.height = h;
  const g = c.getContext('2d')!;
  const k = b.h / h;
  const wb = b.w / k;
  for (let y = 0; y < h; y++)
    for (let x = -pad; x < w + pad; x++) {
      const u = x + 0.5 - fit.dx * h;
      const [p, q] = [at(a, (x + 0.5) * (a.w / w), (y + 0.5) * (a.h / h)), at(b, (fit.flip ? wb - u : u) * k, (y + 0.5) * k)];
      if (p === q) continue;
      g.fillStyle = p ? '#0a4dff99' : '#e0007a99';
      g.fillRect(x + pad, y, 1, 1);
    }
  return c;
}

type Lab = [number, number, number];
export function lab(r: number, g: number, b: number): Lab {
  const [R, G, B] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Lab;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [x, y, z] = [f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), f(0.2126 * R + 0.7152 * G + 0.0722 * B), f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883)];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Lightness counts for less: the same wood in its own shade is one material. */
const apart = (a: Lab, b: Lab): number => Math.hypot((a[0] - b[0]) * 0.85, a[1] - b[1], a[2] - b[2]);
/** Nearer than this = one material; nearer than CLOSE = two that melt together on a phone. */
const SAME = 13;
const CLOSE = 16;

export interface ColourReport { /** Share of the picture that is yellow to orange. */ warm: number; mean: string; tones: { hex: string; share: number }[]; close: [string, string] | null }
/** `px` = r, g, b triplets of the thing itself (no paper). */
export function colours(px: readonly (readonly [number, number, number])[]): ColourReport {
  const hexOf = (c: readonly number[]): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  let warm = 0;
  const sum = [0, 0, 0];
  const sets: { sum: number[]; n: number; lab: Lab }[] = [];
  // Coarse boxes first, then the nearest boxes flow together until all are SAME apart.
  const boxes = new Map<number, { sum: number[]; n: number }>();
  for (const [r, g, b] of px) {
    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    const hue = hi === lo ? 0 : hi === r ? (((g - b) / (hi - lo)) * 60 + 360) % 360 : hi === g ? ((b - r) / (hi - lo)) * 60 + 120 : ((r - g) / (hi - lo)) * 60 + 240;
    if (hue >= 14 && hue <= 58 && (hi - lo) / hi > 0.35) warm++;
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const q = boxes.get(k) ?? { sum: [0, 0, 0], n: 0 };
    [r, g, b].forEach((v, i) => {
      q.sum[i]! += v;
      sum[i]! += v;
    });
    q.n++;
    boxes.set(k, q);
  }
  const mid = (s: { sum: number[]; n: number }): [number, number, number] => s.sum.map((v) => v / s.n) as [number, number, number];
  for (const q of [...boxes.values()].sort((a, b) => b.n - a.n)) {
    const here = lab(...mid(q));
    const near = sets.map((s) => ({ s, d: apart(s.lab, here) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < SAME) {
      q.sum.forEach((v, i) => (near.s.sum[i]! += v));
      near.s.n += q.n;
      near.s.lab = lab(...mid(near.s));
    } else sets.push({ sum: [...q.sum], n: q.n, lab: here });
  }
  const main = sets.filter((s) => s.n / px.length >= 0.03).sort((a, b) => b.n - a.n);
  let close: ColourReport['close'] = null;
  let least = CLOSE;
  main.forEach((a, i) => main.slice(i + 1).forEach((b) => {
    const d = apart(a.lab, b.lab);
    if (d < least && Math.min(a.n, b.n) / px.length >= 0.08) [least, close] = [d, [hexOf(mid(a)), hexOf(mid(b))]];
  }));
  const n = Math.max(1, px.length);
  return { warm: warm / n, mean: hexOf(sum.map((v) => v / n)), tones: main.map((s) => ({ hex: hexOf(mid(s)), share: s.n / n })), close };
}
/** Pictures on a magenta ground, drawn in even light. */
export function colourReport(shots: readonly HTMLCanvasElement[]): ColourReport {
  const px: [number, number, number][] = [];
  for (const c of shots) {
    const { data: d } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.length; i += 4) if (!(d[i]! > 200 && d[i + 1]! < 60 && d[i + 2]! > 200)) px.push([d[i]!, d[i + 1]!, d[i + 2]!]);
  }
  return colours(px);
}
