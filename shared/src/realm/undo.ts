// W-B7 DC16 UNDO LINE, realm twin of ../blockUndo.ts: takes the cells of the last placed line back (newest first). A cell is only undone while
// it still holds the placed block ("<id>" or a stair "<id>@n") and no plant or tree stands on it and no water leans on it (as a punch); the rest is skipped. One ledger entry
// ('block_return'), no gems, no drops.
import type { UndoCell } from '../blockUndo.ts';
import { WORLD_LOCK_ID } from '../config/worlds.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { kindOf, type RealmGrid } from './grid.ts';
import { changedChunks, writeRealmCell } from './place.ts';
import { realmKey } from './state.ts';
import { realmTreeAt } from './trees.ts';
import { holdsWater } from './water.ts';

export interface UndoRealmResult {
  state: GameState;
  returned: number;
  skipped: number;
  changed: { cx: number; cz: number }[];
}

export function undoRealmLine(state: GameState, g: RealmGrid, cells: readonly UndoCell[], blockId: string, at: number): UndoRealmResult {
  if (blockId === WORLD_LOCK_ID) return { state, returned: 0, skipped: cells.length, changed: [] }; // a world's lock never comes loose
  let realm = state.realm;
  let returned = 0;
  let skipped = 0;
  const changed = new Map<string, { cx: number; cz: number }>();
  for (const cell of [...cells].reverse()) {
    const kind = kindOf(g, cell.x, cell.y, cell.z);
    if (kind.split('@')[0] !== blockId || kind.startsWith('t:') || realm.plants[realmKey(cell)] || realmTreeAt(realm, g, cell, at) || holdsWater(g, cell)) {
      skipped++;
      continue;
    }
    realm = writeRealmCell(realm, g, cell, cell.filledLava ? 'lava' : 'air');
    returned++;
    for (const c of changedChunks(cell)) changed.set(`${c.cx},${c.cz}`, c);
  }
  if (returned === 0) return { state, returned, skipped, changed: [] };
  const paid = applyChange({ ...state, realm }, { reason: 'block_return', materials: { [blockId]: returned }, notFound: { [blockId]: returned }, note: 'undo line @realm' }, at);
  return paid ? { state: paid, returned, skipped, changed: [...changed.values()] } : { state, returned: 0, skipped: cells.length, changed: [] };
}
