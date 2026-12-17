import { getMaterialType, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import type { Toast, ToastAction } from '../../ui/toast.ts';

/** Loading stock preserves an earlier Off choice. Only a separate, explicit tap may change it. */
export async function carryMenuAction(
  api: Pick<GameAPI, 'getMenu' | 'setMenuEntry'>, item: MaterialId, here: () => boolean,
  refresh: () => Promise<void>, toast: Toast,
): Promise<ToastAction | null> {
  const read = async () => (await api.getMenu()).find(r => r.id === item);
  const row = await read().catch(() => undefined);
  if (!here() || !row || row.on || row.stock < 1) return null;
  const name = getMaterialType(item).name;
  let used = false;
  return {
    label: 'Put on menu',
    async run() {
      if (used || !here()) return;
      used = true;
      try {
        const current = await read();
        if (!here()) return;
        if (!current || current.stock < 1) return toast(name + ' is out of stock.');
        if (current.on) return toast(name + ' is already on the menu.');
        const rows = await api.setMenuEntry(item, { on: true });
        if (!here()) return;
        if (!rows?.some(r => r.id === item && r.on)) return toast('Could not put ' + name + ' on the menu.');
        await refresh();
        if (here()) toast(name + ' is on the menu.');
      } catch {
        if (here()) toast('Check the menu at the bar.');
      }
    },
  };
}
