// 3D: wires the Avatar panel (avatarPanel3d.ts) into the 3D page: an Avatar entry (the menu tile, the player chip), the panel in the
// one-at-a-time panels, every pick saved through api.setLook and put on the own avatar at once.
import type { AvatarLook } from '@pixel-hotel/shared';
import { ownedClothing, wornClothing } from '@pixel-hotel/shared';
import type { LocalGameAPI } from '../../api/localGameAPI.ts';
import type { Panels } from '../../ui/panels.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { createAvatarPanel3d } from './avatarPanel3d.ts';
import { dyeClothes, dyeKey } from './clothingDye.ts';
import { createWardrobePanel3d } from './wardrobePanel3d.ts';
import { OUTFITS_KEY, togglePiece, parseOutfits, storeOutfits } from './wardrobeModel3d.ts';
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
  /** The clothes' pictures changed colour with the look (clothingDye.ts): the bag draws them again. */
  dyed?(): void;
  /** D24 EI-U1: hands the HUD the opener of the Wardrobe panel (the Menu tile 'Wardrobe'). Missing = no wardrobe entry. */
  addWardrobeEntry?(open: () => void): void;
}

export interface BagOutfit {
  wearing(id: string): boolean;
  toggle(id: string): Promise<boolean>;
}

export function setupAvatar3d(d: Avatar3dDeps): BagOutfit {
  let look: AvatarLook = { ...d.look };
  const dye = (): void => {
    const key = dyeKey();
    void dyeClothes(look).then(() => { if (key !== dyeKey()) d.dyed?.(); });
  };
  // One render of the head, then the small renderer is freed (thumbs3d.ts).
  const portrait = (): void => {
    d.portrait(thumbOf(look, 'head'));
    disposeThumbs();
    dye();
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
  if (d.addWardrobeEntry) {
    // D24 EI-U1 + FH1: the wardrobe shares this one look; saved outfits live on this device (no GameState field, no SAVE bump).
    const store = (): Storage | null => {
      try {
        return window.localStorage;
      } catch {
        return null;
      }
    };
    const wardrobe = createWardrobePanel3d(d.ui, {
      wear: async (next) => {
        const saved = await d.api.setLook(next);
        look = saved;
        d.me.setLook(saved);
        return saved;
      },
      loadOutfits: () => parseOutfits(store()?.getItem(OUTFITS_KEY) ?? null),
      saveOutfits: (list) => {
        try {
          store()?.setItem(OUTFITS_KEY, storeOutfits(list));
        } catch {
          // storage full or blocked: the outfit is not kept
        }
      },
    });
    d.panels.add(
      'wardrobe',
      wardrobe.el,
      () => void d.api.getPlayer().then((p) => wardrobe.opened(p.wardrobe, look, p.seen)),
      () => {
        wardrobe.closed();
        portrait();
      },
    );
    d.addWardrobeEntry(() => d.panels.toggle('wardrobe'));
  }
  portrait();
  return {
    wearing: id => wornClothing(look).includes(id),
    async toggle(id) {
      const next = togglePiece(look, id);
      if (!next) return false;
      const before = wornClothing(look).includes(id);
      look = await d.api.setLook(next);
      d.me.setLook(look);
      portrait();
      return before !== wornClothing(look).includes(id);
    },
  };
}
