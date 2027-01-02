// Profiles and Endesga colours from art-src/ui-icons/iconen1-01jan/swords.py.
// The fist stays at -0.68. All cutting edges meet their reverse at z = 0.
import { C } from './charmGeo.ts';
import { bar, col, leaf, ngon, wrap } from './toolGeo.ts';
import type { ToolPart } from './toolTiers3d.ts';

export type SwordTier = 'starter' | 'copper' | 'iron' | 'steel' | 'mithril' | 'tavern' | 'cutlass';
type Row = readonly [y: number, left: number, right: number];
type Ridge = readonly [fraction: number, depth: number];
const bronze = [C.rust, C.clay, C.peach] as const;
const wood = [C.oak, C.sand, C.cream] as const;
const iron = [C.dusk, C.slate, C.steel] as const;
const silver = [C.steel, C.silver, C.white] as const;
const gold = [C.orange, C.amber, C.butter] as const;

/** Adjacent strips share their vertices. A fuller dips inward, a midrib rises. */
export function blade(rows: readonly Row[], ridges: readonly Ridge[], colours: readonly string[], glow = 0.3): ToolPart[] {
  const columns = ridges.map(([f, z]) => rows.map(([y, l, r]) => [l + (r - l) * f, y, l === r ? 0 : z] as const));
  return colours.map((c, i) => ({ geo: leaf([columns[i]!, columns[i + 1]!], 'lr'), c, glow }));
}

function bladeOf(tier: SwordTier): ToolPart[] {
  switch (tier) {
    case 'starter':
      // Blunt practice blade.
      return blade([[-0.34, -0.15, 0.15], [0.56, -0.14, 0.14], [1.32, -0.11, 0.11], [1.4, -0.065, 0.065]],
        [[0, 0], [0.24, 0.055], [0.67, 0.055], [0.88, 0.04], [1, 0]], [C.cream, C.sand, C.oak, C.walnut]);
    case 'copper':
      return blade([[-0.34, -0.15, 0.15], [0.12, -0.15, 0.15], [0.67, -0.25, 0.25], [0.96, -0.24, 0.24], [1.68, 0, 0]],
        [[0, 0], [0.14, 0.04], [0.4, 0.055], [0.5, 0.095], [0.59, 0.055], [0.88, 0.04], [1, 0]],
        [C.peach, C.clay, C.peach, C.walnut, C.rust, C.walnut]);
    case 'tavern':
      // Falchion with a straight spine and a bellied cutting edge.
      return blade([[-0.34, -0.15, 0.15], [0.05, -0.15, 0.15], [1, -0.15, 0.35], [1.24, -0.15, 0.29], [1.44, -0.15, 0.12], [1.61, -0.15, -0.15]],
        [[0, 0], [0.14, 0.06], [0.29, 0.06], [0.46, 0.04], [0.7, 0.06], [1, 0]],
        [C.silver, C.steel, C.dusk, C.slate, C.silver]);
    case 'cutlass':
      return blade([[-0.34, -0.16, 0.16], [0, -0.05, 0.28], [0.62, 0.01, 0.36], [1, -0.03, 0.29], [1.32, -0.13, 0.1], [1.55, -0.26, -0.26]],
        [[0, 0], [0.14, 0.05], [0.27, 0.065], [0.42, 0.05], [0.65, 0.06], [0.79, 0.05], [1, 0]],
        [C.butter, C.amber, C.slate, C.steel, C.silver, C.white]);
    default: {
      const long = tier === 'mithril';
      const [dark, mid, light, edge] = tier === 'iron' ? [...iron, C.silver] as const : [C.slate, ...silver] as const;
      const end = long ? 1.53 : 1.09;
      const w = long ? 0.155 : 0.17;
      const rows: Row[] = [[-0.34, -0.2, 0.2], [long ? 0.36 : 0.74, -0.19, 0.19], [end, -w, w], [long ? 1.92 : 1.79, 0, 0]];
      const profile: Ridge[] = [[0, 0], [0.18, 0.06], [0.35, 0.065], [0.51, 0.035], [0.65, 0.065], [0.84, 0.06], [1, 0]];
      return [
        ...blade(rows.slice(0, 3), profile, [edge, light, long ? C.sky : dark, long ? C.cyan : light, light, mid]),
        ...blade(rows.slice(2), profile, [edge, light, light, mid, mid, dark]),
      ];
    }
  }
}

export function swordParts(tier: SwordTier): ToolPart[] {
  const long = tier === 'mithril', naval = tier === 'cutlass';
  const guard = tier === 'starter' ? wood : tier === 'tavern' || tier === 'copper' ? bronze : tier === 'iron' ? iron : long ? silver : gold;
  const grip = long || naval ? C.navy : tier === 'starter' || tier === 'tavern' ? C.wine : C.walnut;
  const reach = { starter: 0.34, copper: 0.28, iron: 0.45, steel: 0.45, mithril: 0.64, tavern: 0.4, cutlass: 0.43 }[tier];
  const rise = long ? 0.29 : tier === 'copper' ? 0.13 : 0;
  const end = long || naval ? -1.14 : -1.06;
  const parts: ToolPart[] = [
    ...bladeOf(tier),
    { geo: wrap(end, -0.35, 0.105, 3), c: grip },
    { geo: col([[end - 0.16, 0.07, 0.07, 0.7], [end - 0.065, 0.16, 0.13], [end + 0.065, 0.16, 0.13], [end + 0.16, 0.07, 0.07, 1.2]], ngon(6)), c: naval ? C.cyan : guard[1] },
  ];
  // Thin cross with a lit bevel along the blade side.
  const path = rise ? [-reach, -0.09, 0.09, reach] : [naval ? -0.31 : -reach, reach];
  // Build along Y for leaf(), then rotate back so the cross runs along X.
  const strip = (dy: number, z: number) => path.map(x => [0.32 - dy - (Math.abs(x) === reach ? rise : 0), x, z] as const);
  const bands = [strip(-0.075, 0), strip(-0.04, 0.105), strip(0.04, 0.105), strip(0.075, 0)];
  guard.forEach((c, i) => parts.push({ geo: leaf([bands[i + 1]!, bands[i]!], 'lr').rotateZ(-Math.PI / 2), c }));
  if (long) for (const sign of [-1, 1]) {
    parts.push({ geo: col([[-0.1, 0.06], [0, 0.12], [0.1, 0.06]], ngon(6)), c: C.silver, p: [sign * reach, -0.03, 0] });
  }
  if (naval) parts.push({ geo: bar([[0.38, -0.32, 0.05, 0.07], [0.55, -0.53, 0.05, 0.07], [0.54, -0.71, 0.05, 0.07], [0.08, end, 0.05, 0.07]]), c: C.amber });
  return parts.map(q => ({ ...q, world: q.c }));
}
