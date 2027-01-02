// 3D NEW GAME: the character maker of client/three.html (a new 3D save only). Step 1: the chunky avatar big and live in
// 3D (drag or the arrows to turn it), the look pickers (pickers3d.ts), the display name (the tavern is "<Name>'s Tavern").
// FH-S: no step 2 any more; the hotel gets the default shape (pick another in the empty suite's Room panel). Resolves; createPlayer checks it
// again. Phone first (360 x 780): preview on top, a bottom sheet with the pickers; desktop: preview left, panel right.
import './charMaker3d.css';
import {
  BUILD_CELL,
  DISPLAY_NAME_MAX,
  PALETTE,
  MAKER_LOOK,
  borderRects,
  cleanDisplayName,
  createRoom,
  defaultTavernName,
  doorRect,
  floorRects,
  roomBoundsRect,
  shapesFor,
  suggestDisplayName,
  wallBands,
  type AvatarLook,
  type NewPlayerChoice,
  type RoomShape,
} from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { randomLook } from './lookOptions.ts';
import { createPickers3d } from './pickers3d.ts';
import { createLookPreview } from './preview3d.ts';
import { disposeThumbs } from './thumbs3d.ts';
import { INTRO_TEXT } from '../title/introCopy.ts';

/** A top-down plan of a hotel shape at level 1 (floor with its cells, back walls, borders, the door in gold). */
export function shapePlan(shape: RoomShape, maxW: number, maxH: number): HTMLCanvasElement {
  const room = createRoom(0, 'hotel', 1, 0, shape.id);
  const b = roomBoundsRect(room);
  const s = Math.min(maxW / b.w, maxH / b.h);
  const canvas = el('canvas', 'cm3d-plan');
  canvas.width = Math.round(b.w * s);
  canvas.height = Math.round(b.h * s);
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const at = (r: { x: number; y: number; w: number; h: number }): [number, number, number, number] => [Math.round((r.x - b.x) * s), Math.round((r.y - b.y) * s), Math.ceil(r.w * s), Math.ceil(r.h * s)];
  const fill = (r: { x: number; y: number; w: number; h: number }, c: string): void => {
    g.fillStyle = c;
    g.fillRect(...at(r));
  };
  for (const r of floorRects(room)) {
    fill(r, PALETTE[4] ?? '#b86f50');
    // Cell lines, faint, so the size reads.
    g.fillStyle = 'rgba(62, 39, 49, 0.28)';
    const [x, y, w, h] = at(r);
    for (let cx = BUILD_CELL; cx < r.w; cx += BUILD_CELL) g.fillRect(x + Math.round(cx * s), y, 1, h);
    for (let cy = BUILD_CELL; cy < r.h; cy += BUILD_CELL) g.fillRect(x, y + Math.round(cy * s), w, 1);
  }
  fill(doorRect(room), PALETTE[10] ?? '#feae34');
  for (const r of wallBands(room)) fill(r, PALETTE[3] ?? '#e4a672');
  for (const r of borderRects(room)) fill(r, PALETTE[6] ?? '#3e2731');
  return canvas;
}

function roundBtn(text: string, label: string, on: () => void): HTMLButtonElement {
  const b = el('button', 'cm3d-round', text);
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', on);
  return b;
}

/** The whole new-game setup on the 3D page: the character (the hotel shape is the default, picked later in the suite). */
export function runCharMaker3d(parent: HTMLElement, closed?: AbortSignal): Promise<NewPlayerChoice> {
  return new Promise((resolve) => {
    let look: AvatarLook = { ...MAKER_LOOK };
    const root = el('div', 'cm3d');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Make your character');

    // ---------- The stage: the live preview, the title, turn buttons, Surprise me ----------
    const stageArea = el('div', 'cm3d-stage');
    const preview = createLookPreview('cm3d-big', look);
    const title = el('h1', 'cm3d-title', INTRO_TEXT.makerTitle);
    const turns = el('div', 'cm3d-turns');
    const dice = el('button', 'cm3d-dice', 'Surprise me');
    dice.type = 'button';
    dice.addEventListener('click', () => {
      look = randomLook(look, Math.random);
      preview.setLook(look);
      pickers.setLook(look);
      preview.cheer();
      if (!typed) suggest();
    });
    turns.append(roundBtn('⟲', 'Turn left', () => preview.turn(-1)), dice, roundBtn('⟳', 'Turn right', () => preview.turn(1)));
    stageArea.append(preview.el, title, turns);

    // ---------- The panel: name + look (one step since FH-S) ----------
    const panel = el('div', 'ui-panel cm3d-panel');
    const stepLine = el('div', 'cm3d-step');

    // Step 1
    const step1 = el('div', 'cm3d-page');
    const nameRow = el('label', 'cm3d-name');
    const name = el('input', 'cm3d-name-input');
    name.maxLength = DISPLAY_NAME_MAX;
    name.autocomplete = 'off';
    name.spellcheck = false;
    name.setAttribute('aria-label', 'Display name');
    const tavernLine = el('div', 'cm3d-tavern', 'Your tavern: ...');
    const problem = el('div', 'cm3d-problem');
    nameRow.append(el('span', 'cm3d-label', INTRO_TEXT.nameLabel), name);
    const showTavern = (): void => {
      const clean = cleanDisplayName(wanted());
      tavernLine.textContent = clean ? defaultTavernName(clean) : `Up to ${DISPLAY_NAME_MAX} letters, digits and spaces`;
      tavernLine.classList.toggle('named', clean !== null);
      if (clean) problem.textContent = '';
    };
    // THE FIRST FIVE MINUTES (29 Dec): the name is there already, so Open my tavern works at once. A tap in the box selects it (typing replaces it),
    // Surprise me rolls another one until the player types; an emptied box keeps the suggestion.
    let typed = false;
    let suggested = '';
    const suggest = (): void => {
      suggested = suggestDisplayName(Math.random, suggested);
      name.value = name.placeholder = suggested;
      showTavern();
    };
    const wanted = (): string => (name.value.trim() ? name.value : suggested);
    name.addEventListener('focus', () => !typed && name.select());
    name.addEventListener('input', () => {
      typed = name.value.trim() !== '';
      showTavern();
    });
    suggest();
    const pickers = createPickers3d((next) => {
      look = next;
      preview.setLook(next);
    });
    pickers.setLook(look);
    // FH-S (LF12 part, owner OK 14 Dec): ONE step; the hotel shape is the default here and picked later in the Room panel of
    // the empty suite (game/hotelShapePicker3d.ts).
    const hotelShape = shapesFor('hotel')[0]?.id ?? '';
    let left = false;
    const leave = (): void => {
      if (left) return;
      left = true;
      pickers.stop();
      disposeThumbs();
      // INTRO POLISH: a warm fade into the tavern instead of a hard cut (the game builds under it; reduced motion = gone at once).
      root.classList.add('leaving');
      root.setAttribute('aria-hidden', 'true');
      setTimeout(() => {
        preview.dispose();
        root.remove();
      }, 450);
    };
    closed?.addEventListener('abort', leave); // charMaker/earlyMaker3d.ts: there was a game after all
    const go = textButton(INTRO_TEXT.go, () => {
      const clean = cleanDisplayName(wanted());
      if (!clean) {
        problem.textContent = INTRO_TEXT.nameLetters; // the line above already says the rule (start-up pass: one short line)
        name.focus();
        return;
      }
      leave();
      // ONBOARD-1: a blank innName = the derived "<Name>'s Tavern" (configForChoice).
      resolve({ name: clean, innName: '', look, hotelShape });
    }, 'primary cm3d-go');
    name.addEventListener('keydown', (e) => e.key === 'Enter' && go.click());
    const foot1 = el('div', 'cm3d-foot');
    foot1.append(go);
    // EI-R2: the maker GIVES the top and legs you pick (real wardrobe items); the other start pieces wait at the tailor.
    // TESTER 19 DEC LIVE L4 (360x780: the line under the pickers sat behind 'Open my tavern'): the keep line goes above the tabs.
    step1.append(nameRow, tavernLine, problem, el('div', 'cm3d-hint', INTRO_TEXT.keepHint), pickers.tabs, pickers.body);

    stepLine.textContent = INTRO_TEXT.step1;
    root.dataset.step = '1';
    const scroll = el('div', 'cm3d-scroll');
    scroll.append(step1);
    panel.append(stepLine, scroll, foot1);

    root.append(stageArea, panel);
    parent.appendChild(root);
  });
}
