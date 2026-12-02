// Doll triangle tally (guest avg over 40 looks, role avg / max, every clothing id max): npx tsx art-src/blocky/dollTris.ts
import { CLOTHING, guestLook } from '@pixel-hotel/shared';
import { blockyFigureOf } from '../../client/src/three/people/blocky/figure.ts';
import { DOLLS, VARIANTS } from '../../client/src/three/people/blocky/proportions.ts';
import { lookOf, type Look } from '../../client/src/three/people/look3d.ts';
import { ROLES, roleLook } from '../../client/src/three/people/roles3d.ts';

const FIELD: Record<string, keyof Look> = { hair: 'hairStyle', top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer' };
for (const [name, P] of [['off', VARIANTS.B], ['A', DOLLS.A], ['C', DOLLS.C]] as const) {
  const t = (L: Look): number => blockyFigureOf(L, P).geo.getAttribute('position').count / 3;
  const g = Array.from({ length: 40 }, (_, i) => t(lookOf(guestLook(i))));
  const r = Object.keys(ROLES).map((id) => t(roleLook(id)));
  const base = { ...roleLook('waiter'), hat: undefined, outer: undefined };
  const per = CLOTHING.filter((c) => FIELD[c.slot]).map((c) => t({ ...base, [FIELD[c.slot]!]: c.id } as Look));
  const avg = (a: number[]): number => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
  console.log(name, 'guest avg', avg(g), 'role avg', avg(r), 'role max', Math.max(...r), 'id max', Math.max(...per), 'mats', blockyFigureOf(roleLook('knight'), P).mats.length);
}
