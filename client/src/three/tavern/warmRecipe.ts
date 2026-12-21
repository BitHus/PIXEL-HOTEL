import { cookOf, isWarmServe, stashFor, stashPieces, stoves, type FurnitureItem, type MidwinterView, type Player, type TavernView } from '@pixel-hotel/shared';
import { stoveRecipes } from '../../ui/fishSupper.ts';
import { cropWarning } from '../../ui/showFirst.ts';

export function warmTaskOpen(event: Pick<MidwinterView, 'open' | 'tasks'>): boolean {
  return event.open && event.tasks.some(t => t.id === 'serve' && !t.done);
}

/** Suggest a single new dish that could reach the menu from this kitchen. */
export function warmRecipe(items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'stash' | 'cooks'>,
  { materials, seen }: Pick<Player, 'materials' | 'seen'>) {
  const stove = stoves(items, view.roomId).find(s => !cookOf(view.cooks, s.uid));
  if (!stove || !stashPieces(items, view.roomId).length) return;
  const reserved = cropWarning(seen, materials);
  const dish = stoveRecipes(materials).ready.find(f => isWarmServe(f.id) && !reserved(f.inputs)
    && !materials[f.id] && !stashFor(view.stash, f.id) && !view.cooks.some(c => c.food === f.id));
  if (dish) return { stove, dish };
}
