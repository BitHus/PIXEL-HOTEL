// 3D character maker: the look pickers, shared by the new-game screen and the Avatar panel. A row of word tabs (Body,
// Top, Legs, Shoes, plus Hat (no Hair tab since NO HAIR, owner 3 Dec late) and Cloak when one is owned); each tab shows big picture tiles of its pieces (the 3D
// avatar wearing it, thumbs3d.ts) and one row of colour swatches. Every tap calls onChange at once.
import { PALETTE, RANK_COLORS, SLOT_FIELD, STARTER_WARDROBE, type AvatarLook } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { optionsFor, tabsFor, withPiece, type TabDef } from './lookOptions.ts';
import { madeThumb, thumbOf, ThumbQueue, type Crop } from './thumbs3d.ts';
import { pieceView, thumbLook } from './thumbCrops.ts';

export interface Pickers3d {
  readonly tabs: HTMLElement;
  readonly body: HTMLElement;
  setLook(look: AvatarLook, unlocked?: readonly string[]): void;
  /** The screen closes: no more pictures (before disposeThumbs). */
  stop(): void;
}

const CROP: Record<TabDef['id'], Crop> = { body: 'head', top: 'body', bottoms: 'legs', shoes: 'legs', hat: 'head', outer: 'body', back: 'full', hand: 'full', face: 'head' };

export function createPickers3d(onChange: (look: AvatarLook) => void): Pickers3d {
  const tabs = el('div', 'cm3d-tabs');
  tabs.setAttribute('role', 'tablist');
  const body = el('div', 'cm3d-body');
  let look: AvatarLook | null = null;
  let unlocked: readonly string[] = STARTER_WARDROBE;
  let tab: TabDef['id'] = 'body';

  // 2 JAN: the pictures come one a frame (all at once held a phone still). Until a tile's own is made it keeps the last one it showed: no blank blink.
  const queue = new ThumbQueue();
  const shown = new Map<string, string>();
  const picture = (key: string, l: AvatarLook, crop: Crop, yaw?: number): HTMLImageElement => {
    const img = el('img', 'cm3d-tile-pic');
    img.alt = '';
    img.draggable = false;
    const made = madeThumb(l, crop, yaw);
    const now = made ?? shown.get(key);
    if (now) img.src = now;
    if (made) shown.set(key, made);
    else queue.add(img, () => {
      const url = thumbOf(l, crop, yaw);
      shown.set(key, url);
      return url;
    });
    return img;
  };

  const set = (next: AvatarLook): void => {
    look = next;
    draw();
    onChange(next);
  };

  const tile = (label: string, selected: boolean, pic: HTMLImageElement | null, onPick: () => void, color = ''): HTMLButtonElement => {
    const b = el('button', `cm3d-tile${selected ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(selected));
    b.setAttribute('aria-label', label);
    if (pic) b.appendChild(pic);
    else b.appendChild(el('span', 'cm3d-tile-none', '–'));
    const name = el('span', 'cm3d-tile-name', label);
    b.appendChild(name);
    // A rarer piece: a small bar in its rank colour (rank colours are too dark for text on the night panel).
    if (color) {
      b.classList.add('ranked');
      b.style.setProperty('--rank', color);
    }
    b.addEventListener('click', onPick);
    return b;
  };

  const drawTabs = (): void => {
    tabs.replaceChildren();
    for (const t of tabsFor(unlocked)) {
      const b = el('button', `cm3d-tab${t.id === tab ? ' on' : ''}`, t.label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === tab));
      b.addEventListener('click', () => {
        tab = t.id;
        draw();
      });
      tabs.appendChild(b);
    }
  };

  const draw = (): void => {
    drawTabs();
    queue.clear();
    body.replaceChildren();
    const l = look;
    const t = tabsFor(unlocked).find((x) => x.id === tab);
    if (!l || !t) return;
    // EI-R2: a slot with nothing owned but a colour row (Shoes) shows only the colours (no lone None tile).
    if (t.slot && (!t.color || optionsFor(t.slot, unlocked).length > 0)) {
      const slot = t.slot;
      const field = SLOT_FIELD[slot];
      const now = (l[field] as string | undefined) ?? '';
      const grid = el('div', 'cm3d-tiles');
      if (t.optional) grid.appendChild(tile('None', now === '', null, () => set(withPiece(l, slot, ''))));
      for (const o of optionsFor(slot, unlocked)) {
        const rankColor = o.rank === 'common' ? '' : (PALETTE[RANK_COLORS[o.rank]] ?? '');
        grid.appendChild(tile(o.name, now === o.id, picture(o.id, thumbLook(withPiece(l, slot, o.id), slot), slot === 'top' || slot === 'outer' || slot === 'back' || slot === 'hand' ? pieceView(slot, o.id).crop : CROP[t.id], slot === 'back' ? pieceView(slot, o.id).yaw : undefined), () => set(withPiece(l, slot, o.id)), rankColor));
      }
      body.appendChild(grid);
    }
    if (t.id === 'body' && t.color) {
      // Skin: picture tiles of the face in each tone (pick by looking), no swatch row.
      const { field, list, label } = t.color;
      const grid = el('div', 'cm3d-tiles');
      list.forEach((i, n) => grid.appendChild(tile(`${label} ${n + 1}`, l[field] === i, picture(`${field}${i}`, { ...l, [field]: i }, 'head'), () => set({ ...l, [field]: i }))));
      // FIRST HOUR 18 DEC (360 x 780: the line under the tiles sat half under the Open button's edge): it leads the Body page now.
      body.append(el('div', 'cm3d-hint', 'Drag the figure to turn it.'), grid);
    } else if (t.color) {
      const { field, list, label } = t.color;
      const row = el('div', 'cm3d-colors');
      row.appendChild(el('div', 'cm3d-label', label));
      const sw = el('div', 'cm3d-swatches');
      for (const i of list) {
        const b = el('button', `cm3d-swatch${l[field] === i ? ' selected' : ''}`);
        b.type = 'button';
        b.style.setProperty('--sw', PALETTE[i] ?? '#000');
        b.setAttribute('aria-label', `${label} ${list.indexOf(i) + 1}`);
        b.setAttribute('aria-pressed', String(l[field] === i));
        b.addEventListener('click', () => set({ ...l, [field]: i }));
        sw.appendChild(b);
      }
      row.appendChild(sw);
      body.appendChild(row);
    }
  };

  return {
    tabs,
    body,
    stop: () => queue.clear(),
    setLook(next, u = unlocked) {
      look = { ...next };
      unlocked = u;
      if (!tabsFor(unlocked).some((x) => x.id === tab)) tab = 'body';
      draw();
    },
  };
}
