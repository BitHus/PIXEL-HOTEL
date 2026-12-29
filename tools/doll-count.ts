// Triangles, points and build time of doll E and the live doll D:  npx tsx tools/doll-count.ts [--parts]
// Build time = a look never seen before in a warm program (median of several, every one with the caches of the others in place).
import { guestLook } from '@pixel-hotel/shared';
import { createHash } from 'node:crypto';
import { DOLLS, type Proportions } from '../client/src/three/people/blocky/proportions.ts';
import { BlockyBuilder } from '../client/src/three/people/blocky/builder.ts';
import { blockyFigureOf, buildBlocky } from '../client/src/three/people/blocky/figure.ts';
import { lookOf, type Look } from '../client/src/three/people/look3d.ts';
import { OUTFITS, register } from '../client/src/three/people/rugged/wardrobe.ts';
register();
const med = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1]!;
const cost = (L: Look, P: Proportions): { ms: number; tris: number; points: number } => {
  const t = performance.now();
  const { geo } = blockyFigureOf(L, P);
  const ms = performance.now() - t;
  for (const v of geo.getAttribute('position').array) if (!Number.isFinite(v)) throw new Error('NaN');
  const points = geo.getAttribute('position').count;
  return { ms, tris: (geo.index ? geo.index.count : points) / 3, points };
};
for (const k of ['D', 'E'] as const) {
  const g = Array.from({ length: 160 }, (_, i) => cost(lookOf(guestLook(i)), DOLLS[k])).slice(100);
  console.log(`guests ${k}: ${med(g.map((x) => x.ms)).toFixed(2)} ms (worst ${Math.max(...g.map((x) => x.ms)).toFixed(2)}), ${med(g.map((x) => x.tris))} triangles (worst ${Math.max(...g.map((x) => x.tris))}), ${med(g.map((x) => x.points))} points`);
}
for (const [name, look] of Object.entries(OUTFITS)) {
  const c = cost(look, DOLLS.E);
  console.log(`${name}: ${c.ms.toFixed(2)} ms, ${c.tris} triangles, ${c.points} points`);
  if (!process.argv.includes('--parts')) continue;
  const f = new BlockyBuilder(DOLLS.E);
  buildBlocky(f, look);
  for (const p of f.pieces) {
    const n = (p.geo.index ? p.geo.index.count : p.geo.getAttribute('position').count) / 3;
    if (n >= 8) console.log(`   ${p.bone} ${p.color} ${p.tex ?? '-'} ${n}`);
  }
}
// the live doll's own bytes: they may not change by work on E
const h = createHash('sha1');
for (let i = 0; i < 60; i++) {
  const { geo } = blockyFigureOf(lookOf(guestLook(i)), DOLLS.D);
  for (const a of Object.values(geo.attributes)) h.update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength));
}
console.log('live doll D fingerprint', h.digest('hex').slice(0, 12));
