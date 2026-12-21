// GP3-12 LOOP ARROWS (docs/RESEARCH-GAMEPLAY-3DEC.md): when a loop ends, one line says where its output goes ("6 ore to smelt at the forge."), only while
// the bag still holds that unspent output. Pure: the bag in, one line (or null) out. No reward, no timer, no new faucet.
import { FORGE } from './forge.ts';
import { getMaterialType, materialGroup } from './materials.ts';

export type LoopEnd = 'mine' | 'farm' | 'lake' | 'dungeon' | 'tavern';
export type LoopStation = 'forge' | 'stove' | 'taps' | 'barrel';
export interface LoopArrow { station: LoopStation; line: string }

const ORE = new Set<string>(FORGE.smelting.map((s) => s.ore));

/** Which station each loop's output feeds, by the item's group. */
function stationOf(id: string): LoopStation | null {
  if (ORE.has(id)) return 'forge';
  const g = materialGroup(id);
  if (g === 'crop' || g === 'fish') return 'stove';
  if (g === 'drink') return 'taps';
  return null;
}

const WHICH: Record<LoopEnd, readonly LoopStation[]> = {
  mine: ['forge'], farm: ['stove'], lake: ['stove'], dungeon: ['forge', 'stove'], tavern: ['taps'],
};

/** The line for a loop that just ended, from the bag ({ id: qty }); null when the bag holds nothing that goes on. */
export function loopArrow(ended: LoopEnd, bag: Readonly<Record<string, number>>): LoopArrow | null {
  const totals = new Map<LoopStation, { n: number; name: string }>();
  for (const [id, qty] of Object.entries(bag)) {
    if (qty <= 0) continue;
    const st = stationOf(id);
    if (!st || !WHICH[ended].includes(st)) continue;
    const cur = totals.get(st) ?? { n: 0, name: '' };
    totals.set(st, { n: cur.n + qty, name: cur.name || (materialGroup(id) === 'crop' || materialGroup(id) === 'drink' ? getMaterialType(id as never).name : '') });
  }
  let best: LoopArrow | null = null;
  let bestN = 0;
  for (const st of WHICH[ended]) {
    const t = totals.get(st);
    if (!t || t.n <= bestN) continue;
    bestN = t.n;
    const line = st === 'forge' ? `${t.n} ore in your bag: smelt it at the forge.`
      : st === 'taps' ? `${t.n} ${t.n === 1 ? 'mug' : 'mugs'} in your bag: load ${t.n === 1 ? 'it' : 'them'} on a tap.`
        : `${t.n} ${t.name && t.n === 1 ? t.name.toLowerCase() : t.n === 1 ? 'ingredient' : 'ingredients'} in your bag: cook ${t.n === 1 ? 'it' : 'them'} at the tavern stove.`;
    best = { station: st, line };
  }
  return best;
}
