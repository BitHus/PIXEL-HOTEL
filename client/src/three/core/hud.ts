// 3D HUD (no frames on the permanent HUD): gold top-left and ONE right-edge column of round buttons like the 2D game (ui.css
// .side-buttons): Worlds, Catalog, Build (added by the caller), the OPEN sign (tavern only), turn the room left / right and More
// (day / night, pixel look). One column, so a 360-390 px phone keeps the bottom free for the hotbar. The buttons only call their hooks.
import { el, iconButton } from '../../ui/dom.ts';
import { createToast, type Toast } from '../../ui/toast.ts';
import './hud3d.css';

export interface HudHooks {
  turn(dir: 1 | -1): void;
  toggleNight(): void;
  togglePixel(): void;
  /** Flips the OPEN sign; resolves to the new state. */
  toggleOpen(): Promise<boolean>;
  worlds(): void;
  catalog(): void;
}

export interface Hud {
  toast: Toast;
  /** The info block top-left (gold), for the panel layout. */
  info: HTMLElement;
  setGold(gold: number): void;
  setOpen(open: boolean): void;
  /** The OPEN sign shows only in the tavern. */
  showOpenSign(on: boolean): void;
  /** Puts a button (Build) into the column after Catalog. */
  addButton(b: HTMLElement): void;
  /** Puts another button (Avatar) into the column, just above More. */
  addBeforeMore(b: HTMLElement): void;
  /** Puts a row (Packs, Workshop, Book, Skills) into the More menu, above Day / Night; a click closes the menu. */
  addToMore(b: HTMLElement): void;
}

function roundText(text: string, label: string, on: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', `icon-btn hud3d-txt ${cls}`, text);
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', on);
  return b;
}

export function createHud(ui: HTMLElement, h: HudHooks): Hud {
  const info = el('div', 'hud3d hud3d-info');
  const gold = el('div', 'hud3d-gold');
  info.append(gold);

  const col = el('div', 'side-buttons hud3d-col');
  const worlds = iconButton('worlds', 'Worlds: travel', h.worlds);
  const catalog = iconButton('catalog', 'Catalog', h.catalog);
  const slot = el('span', 'hud3d-slot');
  const sign = roundText('OPEN', 'Open or close the tavern', () => void h.toggleOpen().then((o) => setOpen(o)), 'hud3d-sign');
  const left = roundText('⟲', 'Turn the room left (Z)', () => h.turn(-1));
  const right = roundText('⟳', 'Turn the room right (C)', () => h.turn(1));
  const wrap = el('div', 'more-wrap');
  const menu = el('div', 'ui-panel more-menu hud3d-more');
  const more = iconButton('more', 'More', () => menu.classList.toggle('open'));
  const dayNight = el('button', 'btn small hud3d-builtin', 'Day / Night');
  dayNight.type = 'button';
  dayNight.addEventListener('click', () => {
    h.toggleNight();
    menu.classList.remove('open');
  });
  // RUN 3D-1 #13: Pixel look says what it does (the stage draws at a third of the resolution, chunky and lighter on the GPU).
  let pixelOn = false;
  const pixelName = el('span', 'hud3d-opt-name', 'Pixel look: off');
  const pixel = el('button', 'btn small hud3d-builtin hud3d-opt');
  pixel.type = 'button';
  pixel.append(pixelName, el('span', 'hud3d-opt-hint', 'Big chunky pixels, easier on slow phones'));
  pixel.addEventListener('click', () => {
    h.togglePixel();
    pixelOn = !pixelOn;
    pixelName.textContent = pixelOn ? 'Pixel look: on' : 'Pixel look: off';
    menu.classList.remove('open');
  });
  menu.append(dayNight, pixel);
  wrap.append(more, menu);
  col.append(worlds, catalog, slot, sign, left, right, wrap);
  window.addEventListener('pointerdown', (e) => {
    if (menu.classList.contains('open') && !(e.target instanceof Node && wrap.contains(e.target))) menu.classList.remove('open');
  }, true);
  ui.append(info, col);

  const setOpen = (open: boolean): void => {
    sign.textContent = open ? 'OPEN' : 'SHUT';
    sign.classList.toggle('on', open);
  };
  return {
    toast: createToast(ui),
    info,
    setGold(g) {
      gold.textContent = `Gems ${g}`; // ECON-1: the everyday money
    },
    setOpen,
    showOpenSign(on) {
      sign.hidden = !on;
    },
    addButton(b) {
      slot.replaceWith(b);
    },
    addBeforeMore(b) {
      wrap.before(b);
    },
    addToMore(b) {
      b.addEventListener('click', () => menu.classList.remove('open'));
      const firstBuiltIn = menu.querySelector('.hud3d-builtin');
      if (firstBuiltIn) firstBuiltIn.before(b);
      else menu.append(b);
    },
  };
}
