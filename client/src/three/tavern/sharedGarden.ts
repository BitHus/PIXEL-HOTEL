import { CROP_TYPES, type GameAPI, type Inventory } from '@pixel-hotel/shared';
import { textButton } from '../../ui/dom.ts';

/** One read per open menu, only when an expanded shortage has no seed in the bag.
 * The player cannot plant or harvest without leaving this menu. */
export function sharedGarden(menu: HTMLElement, api: Pick<GameAPI, 'getFarm' | 'getRealm'>,
  bag: () => Inventory['materials'], available: () => boolean, walk: () => void) {
  let visit: Set<string> | undefined;
  const line = () => menu.querySelector<HTMLElement>('.regulars-fold[open] .tonight-shortfall');
  const missing = () => line()?.dataset.seeds?.split(' ').filter(Boolean) ?? [];
  const useful = (seeds: string[]) => CROP_TYPES.some(c => seeds.includes(c.seed)
    && ((bag()[c.seed] ?? 0) > 0 || visit?.has(c.seed)));

  async function checkPlants(here: Set<string>) {
    try {
      const { land } = await api.getFarm();
      if (visit !== here || !(land?.growing || land?.ripe)) return;
      const { realm } = await api.getRealm(0);
      if (visit !== here) return;
      for (const plant of Object.values(realm.plants)) if (!plant.with) here.add(plant.seed);
      refresh();
    } catch { /* Leave both recipes available if the garden cannot be read. */ }
  }
  function refresh() {
    const button = menu.querySelector('.tonight-garden');
    const seeds = missing();
    if (!seeds.length || !available()) return button?.remove();
    if (!useful(seeds)) {
      button?.remove();
      if (!visit) void checkPlants(visit = new Set());
      return;
    }
    if (button) return;
    const go = textButton('Walk to garden', () => {
      if (menu.contains(go) && available() && useful(missing())) walk();
    }, 'tonight-garden');
    go.style.minHeight = '44px';
    line()?.after(go);
  }
  function open() {
    menu.addEventListener('toggle', refresh, true);
    refresh();
  }
  function close() {
    visit = undefined;
    menu.removeEventListener('toggle', refresh, true);
    menu.querySelector('.tonight-garden')?.remove();
  }
  return { open, close, refresh };
}
