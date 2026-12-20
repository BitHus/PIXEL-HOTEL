import { squareTavernDoorRect, type GameAPI, type StallRow, type StallView } from '@pixel-hotel/shared';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';

// The shared buy sheet also resolves on cancel. Check the same seed in the refreshed stock.
export function seedCountIncreased(picked: StallRow, view: StallView): boolean {
  return view.open && view.id === 'seed_barrow' && picked.kind === 'seeds' &&
    view.rows.some(row => row.kind === 'seeds' && row.id === picked.id && row.owned > picked.owned);
}

export function tavernDoorTarget() {
  const d = squareTavernDoorRect();
  return { x: d.x + d.w / 2, y: d.y + d.h / 2 };
}

// Stop on the mat. The existing door button owns the separate choice to enter.
export async function walkFromSeeds(api: Pick<GameAPI, 'walk'>, me: OwnAvatar3d, active: () => boolean, blocked: () => void, arrived?: () => void) {
  const route = me.c.route;
  const path = await api.walk(tavernDoorTarget());
  if (!active() || me.c.route !== route) return;
  if (!path) return blocked();
  if (path.length > 1) me.follow(path, () => { if (active()) arrived?.(); }, true);
  else arrived?.();
}
