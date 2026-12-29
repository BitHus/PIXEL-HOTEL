// DOLL B DETAIL (29 Dec): draws the 21 tileable detail layers of the rugged doll (cloth grain, stitches, leather, metal ...) and writes them as one
// picture: per layer a row of three grey tiles: height | shade | thread. The game turns the heights into normals (people/rugged/detailTex.ts).
//   node tools/doll-detail.mjs [preview.png]
import sharp from 'sharp';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const N = 256;
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../client/src/three/people/rugged/doll-detail.webp');
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const sm = (t) => t * t * (3 - 2 * t);
const step = (a, b, x) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));
/** Value noise that repeats after fx x fy cells. */
const noise = (u, v, fx, fy, s) => {
  const x = u * fx, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y), a = sm(x - x0), b = sm(y - y0);
  const h = (i, j) => hash(mod(i, fx), mod(j, fy), s);
  return (h(x0, y0) * (1 - a) + h(x0 + 1, y0) * a) * (1 - b) + (h(x0, y0 + 1) * (1 - a) + h(x0 + 1, y0 + 1) * a) * b;
};
const fbm = (u, v, f, s, oct = 4, k = 0.5) => {
  let r = 0, a = 1, t = 0;
  for (let i = 0; i < oct; i++) { r += a * noise(u, v, f << i, f << i, s + i * 17); t += a; a *= k; }
  return r / t;
};
/** Distance to the nearest and second nearest of n x n scattered points (repeats). */
const cells = (u, v, n, s) => {
  const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = mod(xi + i, n), cy = mod(yi + j, n);
    const d = Math.hypot(xi + i + 0.15 + 0.7 * hash(cx, cy, s) - x, yi + j + 0.15 + 0.7 * hash(cx, cy, s + 1) - y);
    if (d < d1) { d2 = d1; d1 = d; id = hash(cx, cy, s + 2); } else if (d < d2) d2 = d;
  }
  return [d1, d2, id];
};
const weave = (u, v, n) => {
  const x = u * n + 0.12 * noise(u, v, 8, 8, 3), y = v * n + 0.12 * noise(u, v, 8, 8, 4);
  const a = Math.abs(Math.sin(Math.PI * x)), b = Math.abs(Math.sin(Math.PI * y));
  const over = mod(Math.floor(x) + Math.floor(y), 2) < 0.5;
  return (over ? a * (0.55 + 0.45 * b) : b * (0.55 + 0.45 * a)) * (0.8 + 0.4 * hash(mod(Math.floor(over ? x : y), n), over ? 1 : 2, 9));
};
/** A row of running stitches: 1 on a thread. `d` = distance from the row, `w` = half its width, `n` = stitches per tile. */
const stitches = (u, d, w, n, share = 0.62) => {
  const t = mod(u * n, 1);
  return step(0, 0.1, t) * step(share, share - 0.1, t) * step(w, w * 0.45, Math.abs(d));
};
const hide = (u, v) => {
  const [d1, d2] = cells(u, v, 26, 40);
  const crack = step(0.02, 0.28, d2 - d1);
  const fold = Math.abs(fbm(u, v, 3, 50, 4) - 0.5) * 2;
  const scuff = step(0.6, 0.78, fbm(u, v, 5, 60, 4, 0.62));
  return { h: 0.35 + 0.3 * crack + 0.35 * step(0, 0.16, fold), s: (0.79 + 0.09 * crack + 0.2 * fbm(u, v, 3, 70)) * (0.84 + 0.16 * step(0, 0.12, fold)) + 0.3 * scuff, t: 0 };
};
const linen = (u, v) => {
  const w = weave(u, v, 26), b = fbm(u, v, 3, 20, 4), slub = step(0.66, 0.85, noise(u, v, 5, 64, 33));
  return { h: 0.25 + 0.5 * w + 0.2 * b + 0.12 * slub, s: 0.74 + 0.2 * w + 0.34 * (b - 0.35) + 0.08 * slub, t: 0 };
};
const wool = (u, v) => {
  const f = fbm(u, v, 24, 80, 3, 0.7), b = fbm(u, v, 3, 90, 5, 0.6), c = Math.abs(fbm(u, v, 6, 95, 3) - 0.5) * 2;
  const pil = step(0.72, 0.9, fbm(u, v, 32, 99, 2));
  return { h: 0.2 + 0.45 * f + 0.3 * step(0, 0.35, c) + 0.25 * pil, s: 0.64 + 0.3 * f + 0.3 * b * 1.1 + 0.08 * step(0, 0.3, c) - 0.02, t: 0 };
};
const L = {
  skin: (u, v) => ({ h: 0.5 + 0.12 * fbm(u, v, 8, 1, 4), s: 0.97 + 0.07 * (fbm(u, v, 3, 5, 4) - 0.5), t: 0 }),
  linen, wool, leather: hide,
  boot: (u, v) => {
    const q = hide(u, v), m = fbm(u, v, 4, 130, 5, 0.6), mud = step(0.5, 0.68, m);
    return { h: q.h * (1 - 0.5 * mud) + 0.35 * mud * (0.6 + 0.4 * fbm(u, v, 24, 140, 2)), s: q.s * 0.95, t: 0.24 * mud * (0.6 + 0.4 * fbm(u, v, 16, 150, 3)) };
  },
  metal: (u, v) => {
    const [d1, , id] = cells(u, v, 7, 160);
    const scr = step(0.93, 0.99, noise(u + v, v - u * 2, 48, 3, 170)) + step(0.94, 0.99, noise(u - 2 * v, v + u, 48, 4, 171));
    const pit = step(0.66, 0.8, fbm(u, v, 10, 180, 4, 0.6));
    return { h: 0.35 + 0.5 * Math.min(1, d1 * d1 * 1.6) - 0.12 * pit, s: 0.8 + 0.05 * (id - 0.5) + 0.22 * fbm(u, v, 4, 190, 4) + 0.3 * Math.min(1, scr) - 0.3 * pit, t: 0 };
  },
  quilt: (u, v) => {
    const a = Math.abs(mod((u + v) * 2, 1) - 0.5) * 2, b = Math.abs(mod((u - v) * 2, 1) - 0.5) * 2; // 1 = on a seam
    const e = Math.max(a, b), puff = Math.sqrt(Math.max(0, (1 - a) * (1 - b)));
    const w = linen(u, v);
    const st = Math.max(stitches(u - v, 1 - a, 0.09, 6, 0.55), stitches(u + v, 1 - b, 0.09, 6, 0.55));
    return { h: 0.8 * Math.min(1, puff * 1.5) + 0.12 * w.h + 0.12 * st, s: w.s * (0.62 + 0.4 * step(1, 0.72, e)), t: 0.75 * st };
  },
  hem: (u, v) => {
    const w = wool(u, v * 0.6), st = stitches(u, v - 0.34, 0.09, 6), groove = step(0.14, 0, Math.abs(v - 0.34));
    const roll = Math.sin(Math.PI * Math.min(1, Math.max(0, (v - 0.34) / 0.66)));
    return { h: 0.35 * w.h + 0.35 * roll - 0.25 * groove + 0.45 * st + 0.2, s: w.s * (0.82 + 0.3 * roll) * (1 - 0.32 * groove), t: 0.9 * st };
  },
  strap: (u, v) => {
    const q = hide(u, v * 0.5), e = Math.min(v, 1 - v), st = stitches(u, e - 0.19, 0.045, 7), rim = step(0.12, 0.0, e);
    return { h: 0.4 * q.h + 0.4 * step(0, 0.1, e) - 0.2 * step(0.08, 0, Math.abs(e - 0.19)) + 0.35 * st, s: q.s + 0.3 * rim - 0.14 * step(0.09, 0, Math.abs(e - 0.19)), t: 0.85 * st };
  },
  patch: (u, v) => {
    const w = linen(u, v), e = Math.min(u, v, 1 - u, 1 - v), along = Math.min(u, 1 - u) < Math.min(v, 1 - v) ? v : u;
    const k = mod(along * 5, 1), n = Math.floor(along * 5), len = 0.13 + 0.07 * hash(n, u > v ? 1 : 0, 7);
    const st = step(0.13, 0.07, Math.abs(k - 0.5 + 0.2 * (hash(n, 3, u > 1 - v ? 1 : 0) - 0.5))) * step(len, len - 0.03, e) * step(0.0, 0.02, e);
    return { h: 0.45 * w.h + 0.3 * step(0, 0.08, e) + 0.4 * st, s: w.s * (0.7 + 0.3 * step(0.02, 0.12, e)) , t: 0.95 * st };
  },
  rope: (u, v) => {
    const p = mod(u * 5 + v * 1.4, 1), r = Math.sqrt(Math.max(0, 1 - (2 * p - 1) ** 2)), f = noise(u * 1, v, 64, 24, 200);
    return { h: 0.75 * r + 0.2 * f, s: 0.58 + 0.42 * r + 0.16 * (f - 0.5), t: 0 };
  },
  brocade: (u, v) => {
    // tone on tone: a lattice of leaves, velvet between them
    const x = mod(u * 2, 1) - 0.5, y0 = mod(v * 2, 1) - 0.5, two = Math.abs(x) + Math.abs(y0) > 0.5;
    const cx = two ? x - Math.sign(x) * 0.5 : x, cy = two ? y0 - Math.sign(y0) * 0.5 : y0;
    const r = Math.hypot(cx, cy), th = Math.atan2(cy, cx);
    const leaf = step(0.03, -0.01, r - 0.3 * Math.abs(Math.cos(2 * th)) ** 0.8), vine = step(0.03, 0.012, Math.abs(Math.abs(x) + Math.abs(y0) - 0.5));
    const p = Math.max(leaf, vine), w = weave(u, v, 40), n = fbm(u, v, 4, 210, 4);
    return { h: 0.3 + 0.4 * p + 0.2 * w, s: 0.68 + 0.36 * p + 0.1 * w + 0.16 * (n - 0.5), t: 0 };
  },
  fur: (u, v) => {
    const b = noise(u, v, 9, 4, 220), a = noise(u + 0.03 * Math.sin(6.283 * (v * 2 + b)), v, 46, 5, 221), c = noise(u, v, 90, 12, 222);
    return { h: 0.6 * a + 0.4 * c, s: 0.62 + 0.4 * a + 0.2 * c - 0.1 * b, t: 0 };
  },
  knit: (u, v) => {
    const x = mod(u * 8, 1), side = Math.abs(x - 0.5) * 2, y = mod(v * 10 + side * 0.75, 1);
    const r = Math.sin(Math.PI * y) * Math.sin(Math.PI * Math.min(1, side * 0.9 + 0.12)) ** 0.7, f = fbm(u, v, 32, 230, 2);
    return { h: 0.85 * r + 0.15 * f, s: 0.55 + 0.45 * r + 0.14 * f, t: 0 };
  },
  twill: (u, v) => {
    const p = Math.abs(Math.sin(Math.PI * (u * 28 + v * 28))), b = fbm(u, v, 3, 240, 4);
    return { h: 0.3 + 0.4 * p + 0.3 * b, s: 0.84 + 0.12 * p + 0.22 * (b - 0.5), t: 0 };
  },
  seam: (u, v) => {
    // fine cloth with a gold-thread edge: two rows of small stitches
    const q = L.twill(u, v), e = Math.min(v, 1 - v), st = stitches(u, e - 0.22, 0.07, 10, 0.7);
    return { h: 0.6 * q.h + 0.4 * st + 0.2 * step(0, 0.1, e), s: q.s * (0.8 + 0.2 * step(0, 0.14, e)), t: 0.9 * st };
  },
  // two staves side by side, the grain along them
  wood: (u, v) => {
    const x = mod(u * 2, 1), k = Math.floor(mod(u * 2, 2)), e = Math.min(x, 1 - x), groove = step(0.07, 0.015, e);
    const wob = 0.05 * noise(u, v, 4, 3, 300 + k), g = noise(u + wob, v, 40, 2, 301), b = noise(u + wob, v, 14, 1, 302), f = noise(u, v, 90, 8, 303);
    const kx = mod(u * 2, 2) - (k ? 1.45 : 0.55), kn = Math.hypot(kx * 1.6, (v - (k ? 0.72 : 0.3)) * 1.3), knot = step(0.13, 0.05, kn), ring = 0.5 + 0.5 * Math.sin(kn * 90);
    return { h: 0.45 + 0.3 * g + 0.15 * f - 0.6 * groove - 0.15 * knot, s: (0.72 + 0.26 * g + 0.2 * b + 0.06 * f + (k ? -0.08 : 0.04)) * (1 - 0.55 * groove) * (1 - 0.32 * knot * ring), t: 0 };
  },
  // pale fired clay: smooth, a few hairline cracks, a little smoke
  glaze: (u, v) => {
    const [d1, d2] = cells(u + 0.03 * noise(u, v, 8, 8, 310), v + 0.03 * noise(u, v, 8, 8, 311), 5, 312), c = step(0.035, 0.008, d2 - d1) * step(0.42, 0.6, noise(u, v, 4, 4, 313)), q = fbm(u, v, 3, 314, 4);
    return { h: 0.6 - 0.45 * c + 0.05 * q, s: (0.9 + 0.2 * q) * (1 - 0.5 * c), t: 0 };
  },
  // overlapping round scales, wet
  scale: (u, v) => {
    // a scale hangs down (+v) over the row under it, its tip round
    let q = null;
    for (const up of [1, 0]) {
      const row = Math.floor(v * 6) - up, y = v * 6 - row, x = u * 5 + (mod(row, 2) ? 0.5 : 0), X = mod(x, 1) - 0.5;
      const d = y < 0.75 ? Math.abs(X) * 1.6 * (0.6 + 0.4 * y) : Math.hypot(X, (y - 0.75) * 0.9) / 0.52;
      if (!q && (d < 1 || !up)) q = { d: Math.min(1, d), y, id: hash(mod(Math.floor(x), 5), mod(row, 6), 320) };
    }
    return { h: 0.3 + 0.35 * Math.min(1, q.y) * (1 - q.d ** 6) + 0.2 * (1 - q.d), s: (0.5 + 0.34 * step(0.1, 1.1, q.y) + 0.16 * step(0.6, 0.88, q.d) * step(1, 0.92, q.d) + 0.14 * (q.id - 0.5)) * (1 - 0.35 * step(0.92, 1, q.d)) + 0.12, t: 0 };
  },
  silk: (u, v) => {
    const a = fbm(u, v, 3, 330, 3), l = noise(u, v, 6, 1, 331), f = noise(u, v, 128, 8, 332);
    return { h: 0.5 * a + 0.1 * f, s: 0.82 + 0.2 * a + 0.16 * l + 0.05 * f, t: 0 };
  },
  // ribs of a wing or a fin along v, small ones between them, powder
  vein: (u, v) => {
    const x = mod(u * 3 + 0.05 * Math.sin(v * 6.283), 1), e = Math.min(x, 1 - x), rib = step(0.075, 0.02, e), y = mod(v * 7 + Math.abs(x - 0.5) * 2.4, 1), side = step(0.1, 0.03, Math.min(y, 1 - y)) * 0.45;
    const p = noise(u, v, 90, 90, 340), b = fbm(u, v, 4, 341, 3), k = Math.max(rib, side);
    return { h: 0.4 + 0.5 * rib + 0.2 * side, s: (0.94 + 0.1 * p + 0.12 * (b - 0.5)) * (1 - 0.42 * k), t: 0 };
  },
  plain: () => ({ h: 0.5, s: 1, t: 0 }),
};
// the order is DETAIL in detailTex.ts
const names = ['skin', 'linen', 'wool', 'leather', 'boot', 'metal', 'quilt', 'hem', 'strap', 'patch', 'rope', 'brocade', 'fur', 'knit', 'twill', 'seam', 'wood', 'glaze', 'scale', 'silk', 'vein'];
const img = Buffer.alloc(N * 3 * N * names.length);
names.forEach((n, k) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = L[n]((x + 0.5) / N, (y + 0.5) / N);
    [q.h, q.s / 1.4, q.t].forEach((v, c) => { img[(k * N + y) * N * 3 + c * N + x] = Math.round(255 * Math.min(1, Math.max(0, v))); });
  }
});
const pic = () => sharp(img, { raw: { width: N * 3, height: N * names.length, channels: 1 } });
const info = await pic().webp({ quality: 72, smartSubsample: true }).toFile(out);
console.log(names.length, 'layers,', Math.round(info.size / 1024), 'KB');
if (process.argv[2]) await sharp(await pic().png().toBuffer()).extract({ left: N, top: 0, width: N, height: N * names.length }).png().toFile(process.argv[2]);
