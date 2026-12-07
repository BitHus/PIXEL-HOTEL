// 3D: wires the Avatar panel (avatarPanel3d.ts) into the 3D page: an Avatar entry (the menu tile, the player chip), the panel in the
// one-at-a-time panels, every pick saved through api.setLook and put on the own avatar at once.
import type { AvatarLook } from '@pixel-hotel/shared';
import { ownedClothing } from '@pixel-hotel/shared';
import type { LocalGameAPI } from '../../api/localGameAPI.ts';
import type { Panels } from '../../ui/panels.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { createAvatarPanel3d } from './avatarPanel3d.ts';
import { disposeThumbs, thumbOf } from './thumbs3d.ts';

export interface Avatar3dDeps {
  api: LocalGameAPI;
  ui: HTMLElement;
  panels: Panels;
  me: OwnAvatar3d;
  /** The look the avatar wears now (the room's own avatar). */
  look: AvatarLook;
  /** Hands the HUD the opener of the Avatar panel (the menu tile and the player chip call it). */
  addEntry(open: () => void): void;
  /** The head picture of the look (a data URL) for the player chip: at the start and after the panel closes. */
  portrait(url: string): void;
}

export function setupAvatar3d(d: Avatar3dDeps): void {
  let look: AvatarLook = { ...d.look };
  // One render of the head, then the small renderer is freed (thumbs3d.ts).
  const portrait = (): void => {
    d.portrait(thumbOf(look, 'head'));
    disposeThumbs();
  };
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
    () => void d.api.getPlayer().then((p) => panel.opened(look, ownedClothing(p), p.name)),
    () => {
      panel.closed();
      portrait();
    },
  );
  d.addEntry(() => d.panels.toggle('avatar'));
  portrait();
}
