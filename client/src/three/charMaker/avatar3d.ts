// 3D: wires the Avatar panel (avatarPanel3d.ts) into the 3D page: a round Avatar button in the HUD column, the panel in the
// one-at-a-time panels, every pick saved through api.setLook and put on the own avatar at once.
import type { AvatarLook } from '@pixel-hotel/shared';
import type { LocalGameAPI } from '../../api/localGameAPI.ts';
import { iconButton } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { createAvatarPanel3d } from './avatarPanel3d.ts';

export interface Avatar3dDeps {
  api: LocalGameAPI;
  ui: HTMLElement;
  panels: Panels;
  me: OwnAvatar3d;
  /** The look the avatar wears now (the room's own avatar). */
  look: AvatarLook;
  /** Puts the Avatar button into the HUD column. */
  addButton(b: HTMLElement): void;
}

export function setupAvatar3d(d: Avatar3dDeps): void {
  let look: AvatarLook = { ...d.look };
  const panel = createAvatarPanel3d(d.ui, (next) => {
    look = next;
    d.me.setLook(next);
    void d.api.setLook(next).then((saved) => {
      // The API may correct a look it does not allow: the room shows what was saved.
      if (saved && JSON.stringify(saved) !== JSON.stringify(next)) {
        look = saved;
        d.me.setLook(saved);
      }
    });
  });
  d.panels.add(
    'avatar',
    panel.el,
    () => void d.api.getPlayer().then((p) => panel.opened(look, p.unlockedClothing, p.name)),
    () => panel.closed(),
  );
  d.addButton(iconButton('avatar', 'Avatar: your look', () => d.panels.toggle('avatar')));
}
