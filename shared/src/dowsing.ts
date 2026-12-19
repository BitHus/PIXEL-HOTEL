// RB6 DOWSING LANTERN (docs/RESEARCH-RARE-BLOCKS-19DEC.md item 13, ROADMAP RB6). A bag item, made at the carpentry bench from 3 crystal + 1
// lantern block, never used up: while it is in the bag it glows brighter the nearer a RARE SPOT is. In the mine a rare spot is an
// unbroken rare node (crystal, gold vein, diamond: DigState.rare); on the land it is a WILD rock that can hold a hidden scarce agent
// (REALM_AGENT_FINDS: live cinder beside lava, gilt in the deep vein). Rime is left out: its rock lies open to the sky, in plain sight.
// It only TELLS: no find chance, drop, gem or roll changes, and nothing is spent. Pure (the client asks every DOWSE_EVERY_MS).
import { DUNGEON_BLOCK } from './config/dungeon.ts';
import { DOWSE_ITEM, DOWSE_LAND_CELLS, DOWSE_MIN_GLOW, DOWSE_MINE_BLOCKS } from './config/dowsing.ts';
import { REALM_CINDER_REACH } from './config/blocks.ts';
import { digCellCenter } from './dungeon/mineStep.ts';
import { getMineBlock, type MineBlockId } from './dungeon/mineBlocks.ts';
import type { DungeonRun } from './dungeon/run.ts';
import { inside, isLava, kindOf, type RealmCell, type RealmGrid } from './realm/grid.ts';
import { agentFinds } from './realm/punch.ts';

/** What the lantern feels: its glow 0..1 (0 = dark), what it feels (a mine kind or an agent seed id) and how far (blocks / cells). */
export interface Dowse {
  glow: number;
  what: string | null;
  dist: number;
}

export const DOWSE_DARK: Dowse = { glow: 0, what: null, dist: Infinity };

/** True when the bag holds a dowsing lantern. */
export function hasDowsingLantern(materials: Readonly<Record<string, number | undefined>>): boolean {
  return (materials[DOWSE_ITEM] ?? 0) > 0;
}

/** The glow at a distance: 1 on the spot, falling to 0 at `reach` (eased, so it brightens fast at the end). Never below 0. */
export function dowseGlow(dist: number, reach: number): number {
  if (!(dist >= 0) || dist >= reach) return 0;
  const t = 1 - dist / reach;
  const g = t * t * (3 - 2 * t);
  return g < DOWSE_MIN_GLOW ? 0 : g;
}

/** The mine: the nearest unbroken rare node of the cave floor (DigState.rare, still that kind) within DOWSE_MINE_BLOCKS. */
export function mineDowse(run: Pick<DungeonRun, 'dig' | 'player' | 'map'>, reach = DOWSE_MINE_BLOCKS): Dowse {
  const d = run.dig;
  if (!d) return DOWSE_DARK;
  let best = DOWSE_DARK;
  for (const cell of d.rare) {
    const kind = d.kinds[cell];
    if (!kind || !getMineBlock(kind as MineBlockId).rare) continue; // broken (open floor) or changed
    const c = digCellCenter(cell, run.map.cols);
    const dist = Math.hypot(c.x - run.player.x, c.y - run.player.y) / DUNGEON_BLOCK;
    if (dist < best.dist) best = { glow: dowseGlow(dist, reach), what: kind, dist };
  }
  return best.glow > 0 ? best : DOWSE_DARK;
}

/** True when a lava cell lies within REALM_CINDER_REACH columns of (x, z) at height y - 1 or above (punch.ts terrainSpot, from a list). */
function lavaBeside(lava: readonly RealmCell[], x: number, y: number, z: number): boolean {
  const r = REALM_CINDER_REACH;
  return lava.some((l) => Math.abs(l.x - x) <= r && Math.abs(l.z - z) <= r && l.y >= y - 1);
}

/**
 * The land: the nearest WILD rock (t:stone / t:granite) within `reach` cells of `at` that can hold a hidden scarce agent by the live rule
 * (punch.ts agentFinds: beside lava = cinder, the deep vein = gilt; the sky spot (rime) never counts here). Reads the live grid.
 */
export function landDowse(g: RealmGrid, at: RealmCell, reach = DOWSE_LAND_CELLS): Dowse {
  const r = Math.ceil(reach);
  const R = REALM_CINDER_REACH;
  // the lava cells that can touch a rock in the box (columns reach + R round the avatar, any height)
  const lava: RealmCell[] = [];
  for (let z = at.z - r - R; z <= at.z + r + R; z++)
    for (let x = at.x - r - R; x <= at.x + r + R; x++)
      for (let y = Math.max(0, at.y - r - 1); y < g.h; y++) if (inside(g, x, y, z) && isLava(g, x, y, z)) lava.push({ x, y, z });
  let best = DOWSE_DARK;
  for (let y = Math.max(0, at.y - r); y <= at.y + r; y++)
    for (let z = at.z - r; z <= at.z + r; z++)
      for (let x = at.x - r; x <= at.x + r; x++) {
        const dist = Math.hypot(x - at.x, y - at.y, z - at.z);
        if (dist >= reach || dist >= best.dist || !inside(g, x, y, z)) continue;
        const kind = kindOf(g, x, y, z);
        if (kind !== 't:stone' && kind !== 't:granite') continue;
        const finds = agentFinds(kind, { sky: false, lava: lavaBeside(lava, x, y, z), y });
        if (finds.length === 0) continue;
        best = { glow: dowseGlow(dist, reach), what: finds[0]!.seed, dist };
      }
  return best.glow > 0 ? best : DOWSE_DARK;
}

/** The lantern's one line when it first wakes in a place (null = dark). */
export function dowseLine(d: Dowse): string | null {
  if (d.glow <= 0 || !d.what) return null;
  if (d.what === 'cinder_seed') return 'Your dowsing lantern stirs: the rock near the lava may hide live cinder.';
  if (d.what === 'gilt_seed') return 'Your dowsing lantern stirs: the deep rock here may hide gilt.';
  return 'Your dowsing lantern stirs: something rare lies close.';
}
