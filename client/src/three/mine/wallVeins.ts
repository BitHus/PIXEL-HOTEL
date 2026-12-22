// M3 WALL VEINS, 3D side, pure (no three.js, tested): which ore stands IN the wall now and which way it faces, and the words of the choice at
// the fork and of what an ore is for. The rules are shared/src/dungeon/wallVein.ts.
import { bagMaterials, FORGE, getMaterialType, getMineBlock, isWallHeart, openForks, wallCell, type DungeonRun, type MaterialId, type MineBlockId, type RunBag, type TripGoal, type WallBranch } from '@pixel-hotel/shared';

export interface WallNode {
  cell: number;
  /** One step from the ore toward the open side (the cell before it). */
  dc: number;
  dr: number;
  heart: boolean;
}

/** The ore standing in a wall now, on seen cells: it is drawn as rock with the vein running up its face. */
export function wallNodes(run: DungeonRun, seen: ReadonlySet<number>): WallNode[] {
  const d = run.dig;
  const out: WallNode[] = [];
  const cols = run.map.cols;
  for (const v of d?.walls ?? []) {
    const t = v.trunk;
    // The mouth faces away from the cell behind it.
    const before = (cell: number): number => {
      const w = wallCell([v], cell)!;
      if (w.branch === null) return w.index === 0 ? t[0]! * 2 - t[1]! : t[w.index - 1]!;
      return w.index === 0 ? t[t.length - 1]! : v.fork[w.branch].cells[w.index - 1]!;
    };
    for (const cell of [...t, ...v.fork[0].cells, ...v.fork[1].cells]) {
      if (!seen.has(cell) || !d!.kinds[cell] || d!.kinds[cell] === 'bedrock') continue;
      const step = before(cell) - cell;
      out.push({ cell, dc: Math.abs(step) === 1 ? step : 0, dr: Math.abs(step) === 1 ? 0 : step / cols, heart: isWallHeart(d!.walls, cell) });
    }
  }
  return out;
}

/** How many of each kind the hidden cells of the wall veins can still show (room in the instanced meshes). */
export function wallKindCounts(run: DungeonRun): Map<MineBlockId, number> {
  const out = new Map<MineBlockId, number>();
  const add = (k: MineBlockId, n: number): void => void out.set(k, (out.get(k) ?? 0) + n);
  for (const v of run.dig?.walls ?? []) {
    add(v.kind, v.trunk.length);
    for (const b of v.fork) add(b.kind, b.cells.length);
  }
  return out;
}

const oreName = (kind: MineBlockId): string => getMaterialType(getMineBlock(kind).drop!.item).name;

export interface ForkSign {
  cell: number;
  item: MaterialId;
  title: string;
  line: string;
  /** Amber: the roof there comes down. */
  risky: boolean;
}

/** The two signs at an open fork whose ores are both seen (null = no choice now, or the player already hits one side). */
export function forkSigns(run: DungeonRun, seen: ReadonlySet<number>): ForkSign[] | null {
  const d = run.dig;
  const open = openForks(d).find((f) => seen.has(f.firm) && seen.has(f.rich) && !d!.hits[f.firm] && !d!.hits[f.rich]);
  if (!open) return null;
  const sign = (cell: number, b: WallBranch): ForkSign => {
    const hard = getMineBlock(b.kind).hard && !run.player.minesMithril;
    return { cell, item: getMineBlock(b.kind).drop!.item, title: `${oreName(b.kind)} x${b.cells.length}${b.loose ? '+' : ''}`, line: hard ? 'Needs a steel pickaxe' : b.loose ? 'Roof falls!' : 'Safe roof', risky: b.loose === true };
  };
  return [sign(open.firm, open.vein.fork[0]), sign(open.rich, open.vein.fork[1])];
}

/** What the ore under the pickaxe is for: the trip's forge goal with the ore at home and in the bag counted ("ore 4 of 9"); null = not for it. */
export function goalOre(kind: MineBlockId, goal: TripGoal | null, home: Partial<Record<MaterialId, number>> | null, bag: RunBag): { id: string; name: string; have: number; need: number } | null {
  if (!goal || goal.kind !== 'forge' || !home) return null;
  const item = getMineBlock(kind).drop?.item;
  const smelt = FORGE.smelting.find((s) => s.ore === item);
  const bars = smelt ? goal.needs[smelt.bar] : undefined;
  if (!smelt || !bars) return null;
  const carried = bagMaterials(bag);
  const count = (id: MaterialId): number => (home[id] ?? 0) + (carried[id] ?? 0);
  const need = bars * FORGE.orePerBar;
  return { id: goal.id, name: goal.name, have: Math.min(need, count(smelt.bar) * FORGE.orePerBar + count(smelt.ore)), need };
}
