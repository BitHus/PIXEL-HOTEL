// Clothing r1 triangle tally per piece (on the waiter base) + the worst full look: npx tsx art-src/blocky/clothTris.ts
import { CLOTHING, guestLook } from '@pixel-hotel/shared';
import { blockyFigureOf } from '../../client/src/three/people/blocky/figure.ts';
import { lookOf, type Look } from '../../client/src/three/people/look3d.ts';
import { roleLook } from '../../client/src/three/people/roles3d.ts';

const FIELD: Record<string, keyof Look> = { hair: 'hairStyle', top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer' };
const t = (L: Look): number => blockyFigureOf(L).geo.getAttribute('position').count / 3;
const base = { ...roleLook('waiter'), hat: undefined, outer: undefined, apron: false } as Look;
const b0 = t(base);
console.log('base', b0);
const rows = CLOTHING.filter((c) => FIELD[c.slot]).map((c) => [c.slot, c.id, c.rank, t({ ...base, [FIELD[c.slot]!]: c.id } as Look) - b0] as const);
for (const r of rows) console.log(r.join('\t'));
const g = Array.from({ length: 40 }, (_, i) => t(lookOf(guestLook(i))));
console.log('guest avg', Math.round(g.reduce((s, x) => s + x, 0) / g.length));
// The heaviest mix (blocky.test.ts 'heaviest mix': the 3 heaviest per slot, every combination).
const ids = (slot: string): string[] => CLOTHING.filter((c) => c.slot === slot).map((c) => c.id);
const cost = (slot: string, id: string, extra: Partial<Look> = {}): number => t({ ...base, ...extra, [FIELD[slot]!]: id } as Look);
const worst = (slot: string, extra: Partial<Look> = {}): string[] => ids(slot).sort((a, b) => cost(slot, b, extra) - cost(slot, a, extra)).slice(0, 3);
let max = 0;
let at = '';
const hairs = [...new Set([...worst('hair'), ...worst('hair', { hat: 'straw_hat' })])];
for (const top of worst('top')) for (const bottoms of worst('bottoms')) for (const hairStyle of hairs) for (const hat of [undefined, ...worst('hat')]) for (const outer of [undefined, ...worst('outer')]) {
  const n = t({ ...base, top, bottoms, hairStyle, hat, outer, apron: true });
  if (n > max) [max, at] = [n, [top, bottoms, hairStyle, hat, outer].join('+')];
}
console.log('worst mix', max, at);
