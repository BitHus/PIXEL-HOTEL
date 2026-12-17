// 3D NEW GAME: the character maker of client/three.html (a new 3D save only). Step 1: the chunky avatar big and live in
// 3D (drag or the arrows to turn it), the look pickers (pickers3d.ts), the display name (the tavern is "<Name>'s Tavern").
// Step 2: the hotel room shape, as in 2D (the tavern is one fixed shape). Resolves with the choice; createPlayer checks it
// again. Phone first (360 x 780): preview on top, a bottom sheet with the pickers; desktop: preview left, panel right.
import './charMaker3d.css';
import {
  BUILD_CELL,
  DISPLAY_NAME_MAX,
  PALETTE,
  START_LOOK,
  borderRects,
  cleanDisplayName,
  createRoom,
  defaultTavernName,
  doorRect,
  floorRects,
  roomBoundsRect,
  shapesFor,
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

/** The whole new-game setup on the 3D page: character, then the hotel shape. */
export function runCharMaker3d(parent: HTMLElement, start: AvatarLook = START_LOOK): Promise<NewPlayerChoice> {
  return new Promise((resolve) => {
    let look: AvatarLook = { ...start };
    let hotelShape = '';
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
    });
    turns.append(roundBtn('⟲', 'Turn left', () => preview.turn(-1)), dice, roundBtn('⟳', 'Turn right', () => preview.turn(1)));
    stageArea.append(preview.el, title, turns);

    // ---------- The panel: step 1 (name + look), step 2 (room shape) ----------
    const panel = el('div', 'ui-panel cm3d-panel');
    const stepLine = el('div', 'cm3d-step');

    // Step 1
    const step1 = el('div', 'cm3d-page');
    const nameRow = el('label', 'cm3d-name');
    const name = el('input', 'cm3d-name-input');
    name.maxLength = DISPLAY_NAME_MAX;
    name.placeholder = INTRO_TEXT.namePlaceholder;
    name.autocomplete = 'off';
    name.spellcheck = false;
    name.setAttribute('aria-label', 'Display name');
    const tavernLine = el('div', 'cm3d-tavern', 'Your tavern: ...');
    const problem = el('div', 'cm3d-problem');
    nameRow.append(el('span', 'cm3d-label', INTRO_TEXT.nameLabel), name);
    const showTavern = (): void => {
      const clean = cleanDisplayName(name.value);
      tavernLine.textContent = clean ? defaultTavernName(clean) : `Up to ${DISPLAY_NAME_MAX} letters, digits and spaces`;
      tavernLine.classList.toggle('named', clean !== null);
      if (clean) problem.textContent = '';
    };
    name.addEventListener('input', showTavern);
    showTavern();
    const pickers = createPickers3d((next) => {
      look = next;
      preview.setLook(next);
    });
    pickers.setLook(look);
    const next = textButton(INTRO_TEXT.next, () => {
      if (!cleanDisplayName(name.value)) {
        problem.textContent = INTRO_TEXT.nameMissing; // the line above already says the rule (start-up pass: one short line)
        name.focus();
        return;
      }
      show(2);
    }, 'primary cm3d-go');
    name.addEventListener('keydown', (e) => e.key === 'Enter' && next.click());
    const foot1 = el('div', 'cm3d-foot');
    foot1.append(next);
    // EI-R2: the maker GIVES the top and legs you pick (real wardrobe items); the other start pieces wait at the tailor.
    step1.append(nameRow, tavernLine, problem, pickers.tabs, pickers.body, el('div', 'cm3d-hint', INTRO_TEXT.keepHint));

    // Step 2
    const step2 = el('div', 'cm3d-page');
    const grid = el('div', 'cm3d-shapes');
    const shapes = shapesFor('hotel');
    hotelShape = shapes[0]?.id ?? '';
    const cards = shapes.map((shape) => {
      const card = el('button', 'cm3d-shape');
      card.type = 'button';
      card.append(shapePlan(shape, 120, 84), el('span', 'cm3d-shape-name', shape.name));
      card.addEventListener('click', () => {
        hotelShape = shape.id;
        for (const [id, c] of cards) c.classList.toggle('selected', id === hotelShape);
      });
      grid.appendChild(card);
      return [shape.id, card] as const;
    });
    for (const [id, c] of cards) c.classList.toggle('selected', id === hotelShape);
    step2.append(el('h2', 'cm3d-h2', INTRO_TEXT.roomTitle), el('div', 'cm3d-sub', INTRO_TEXT.roomSub), grid);
    const back = textButton(INTRO_TEXT.back, () => show(1), 'cm3d-back');
    const go = textButton(INTRO_TEXT.go, () => {
      const clean = cleanDisplayName(name.value);
      if (!clean) return show(1);
      disposeThumbs();
      // INTRO POLISH: a warm fade into the tavern instead of a hard cut (the game builds under it; reduced motion = gone at once).
      root.classList.add('leaving');
      root.setAttribute('aria-hidden', 'true');
      setTimeout(() => {
        preview.dispose();
        root.remove();
      }, 450);
      // ONBOARD-1: a blank innName = the derived "<Name>'s Tavern" (configForChoice).
      resolve({ name: clean, innName: '', look, hotelShape });
    }, 'primary cm3d-go');
    const foot2 = el('div', 'cm3d-foot');
    foot2.append(back, go);

    const show = (n: 1 | 2): void => {
      stepLine.textContent = n === 1 ? INTRO_TEXT.step1 : INTRO_TEXT.step2;
      step1.hidden = n !== 1;
      foot1.hidden = n !== 1;
      step2.hidden = n !== 2;
      foot2.hidden = n !== 2;
      root.dataset.step = String(n);
    };
    const scroll = el('div', 'cm3d-scroll');
    scroll.append(step1, step2);
    panel.append(stepLine, scroll, foot1, foot2);
    show(1);

    root.append(stageArea, panel);
    parent.appendChild(root);
  });
}
