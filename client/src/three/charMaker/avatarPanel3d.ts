// 3D Avatar panel (a side panel via ui/panelShell.ts): the same pickers as the character maker, with the owned hats and
// cloaks too, and a small live 3D preview that is made when the panel opens and freed when it closes. Every pick calls
// onChange (the caller saves it through api.setLook and dresses the avatar in the room).
import './charMaker3d.css';
import type { AvatarLook } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import { createPickers3d } from './pickers3d.ts';
import { createLookPreview, type LookPreview } from './preview3d.ts';
import { disposeThumbs } from './thumbs3d.ts';

export interface AvatarPanel3d {
  readonly el: HTMLElement;
  /** Panel opened: the preview starts with this look and the owned clothing. */
  opened(look: AvatarLook, unlocked: readonly string[], name: string): void;
  /** Panel closed: the preview's renderer is freed. */
  closed(): void;
}

export function createAvatarPanel3d(parent: HTMLElement, onChange: (look: AvatarLook) => void): AvatarPanel3d {
  const shell = panelShell(parent, 'avatar-panel cm3d-avatar-panel', 'Avatar');
  const stage = el('div', 'cm3d-mini');
  const nameTag = el('div', 'cm3d-mini-name');
  let preview: LookPreview | null = null;
  const pickers = createPickers3d((look) => {
    preview?.setLook(look);
    onChange(look);
  });
  stage.append(nameTag);
  shell.body.append(stage, pickers.tabs, pickers.body);
  return {
    el: shell.el,
    opened(look, unlocked, name) {
      preview?.dispose();
      preview = createLookPreview('cm3d-small', look, 1);
      stage.prepend(preview.el);
      nameTag.textContent = name;
      pickers.setLook(look, unlocked);
    },
    closed() {
      preview?.dispose();
      preview = null;
      pickers.stop();
      disposeThumbs();
    },
  };
}
