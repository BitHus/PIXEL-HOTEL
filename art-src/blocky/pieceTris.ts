// Which pieces of one look cost the triangles: npx tsx art-src/blocky/pieceTris.ts top=wayfarer_cloak bottoms=kilt hairStyle=braids hat=wool_cap outer=belt
import { BlockyBuilder } from '../../client/src/three/people/blocky/builder.ts';
import { buildBlocky } from '../../client/src/three/people/blocky/figure.ts';
import { roleLook } from '../../client/src/three/people/roles3d.ts';
import type { Look } from '../../client/src/three/people/look3d.ts';
const L = { ...roleLook('waiter'), hat: undefined, outer: undefined, held: undefined, apron: true } as Look;
for (const a of process.argv.slice(2)) { const [k, v] = a.split('='); (L as unknown as Record<string, string>)[k!] = v!; }
const f = new BlockyBuilder();
buildBlocky(f, L);
const tri = (g: { getAttribute: (n: string) => { count: number }; index: unknown }) => g.getAttribute('position').count / 3;
let sum = 0;
const rows = f.pieces.map((p, i) => { const n = tri(p.geo as never); sum += n; return [i, p.bone, p.color, n] as const; });
rows.sort((a, b) => b[3] - a[3]);
for (const r of rows.slice(0, 40)) console.log(r.join('\t'));
console.log('total', sum, 'pieces', rows.length);
