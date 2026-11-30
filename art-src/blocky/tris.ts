// Triangle tally per blocky clothing piece: npx tsx art-src/blocky/tris.ts
import { CLOTHING } from '@pixel-hotel/shared';
import { BlockyBuilder } from '../../client/src/three/people/blocky/builder.ts';
import { buildHands, buildHead } from '../../client/src/three/people/blocky/body.ts';
import { BOTTOMS, buildShoes, buildWaistApron, OUTER, TOPS } from '../../client/src/three/people/blocky/clothes.ts';
import { HAIR } from '../../client/src/three/people/blocky/hair.ts';
import { HATS } from '../../client/src/three/people/blocky/hats.ts';
import { ROLE_ONLY, roleLook } from '../../client/src/three/people/roles3d.ts';
import { fixedColors } from '../../client/src/three/people/look3d.ts';

const L = roleLook('waiter');
const count = (run: (f: BlockyBuilder) => void): number => {
  const f = new BlockyBuilder();
  run(f);
  return f.pieces.reduce((n, p) => n + p.geo.getAttribute('position').count / 3, 0);
};
console.log('head', count((f) => buildHead(f, L)), 'hands', count((f) => buildHands(f, L)), 'shoes', count((f) => buildShoes(f, L)), 'apron', count((f) => buildWaistApron(f)));
const ids = (slot: string): string[] => [...CLOTHING.filter((c) => c.slot === slot).map((c) => c.id), ...(((ROLE_ONLY as Record<string, readonly string[]>)[slot]) ?? [])];
for (const [slot, run] of [
  ['hair', (id: string, f: BlockyBuilder) => HAIR[id]!(f, L.hair, false)],
  ['top', (id: string, f: BlockyBuilder) => TOPS[id]!(f, L)],
  ['bottoms', (id: string, f: BlockyBuilder) => BOTTOMS[id]!(f, L)],
  ['hat', (id: string, f: BlockyBuilder) => HATS[id]!.build(f, ...fixedColors(id, HATS[id]!.fallback))],
  ['outer', (id: string, f: BlockyBuilder) => OUTER[id]!(f, ...fixedColors(id, ['walnut', 'gold']))],
] as const) {
  console.log(slot, ids(slot).map((id) => `${id}=${count((f) => run(id, f))}`).join(' '));
}
