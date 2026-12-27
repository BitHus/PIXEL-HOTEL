// A RESIDENT'S ROOM on screen (27 Dec, vault 'Voorbeeldkamers'): the small tag that says whose room this is (always 'Townsfolk', never a
// player), and in the SAME spot at the bottom ONE line for the piece you tapped: its name in its rank's colour and how to get it (the top
// belongs to the guide). The next tap replaces the line, it goes away by itself after its reading time, and a tap on it opens the ordinary item card (the recipe is there). No rules here.
import { readingMs, type Rank } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { openItemCard } from '../../ui/itemCard.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import './residentInfo3d.css';

export interface PieceLine {
  /** The furniture id for the item card; null = a floor or a wall (no card). */
  id: string | null;
  name: string;
  rank: Rank;
  how: string;
}

export function createResidentInfo(ui: HTMLElement) {
  const tag = el('div', 'resident-tag');
  tag.hidden = true;
  const line = el('button', 'resident-line');
  line.type = 'button';
  line.hidden = true;
  let inside = false;
  let shown: PieceLine | null = null;
  let timer = 0;
  const hide = (): void => {
    window.clearTimeout(timer);
    line.hidden = true;
    tag.hidden = !inside;
    shown = null;
  };
  // A press on the line never reaches the room under it.
  line.addEventListener('pointerdown', (e) => e.stopPropagation());
  line.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = shown?.id;
    if (!id) return;
    hide();
    openItemCard(ui, id);
  });
  ui.append(tag, line);
  return {
    enter(owner: string): void {
      tag.replaceChildren(el('span', 'resident-name', owner), el('span', 'resident-kind', 'Townsfolk'));
      inside = true;
      hide();
    },
    leave(): void {
      inside = false;
      hide();
    },
    show(p: PieceLine): void {
      window.clearTimeout(timer);
      shown = p;
      line.replaceChildren(rarityNameEl(p.name, p.rank), el('span', 'resident-how', p.how));
      line.classList.toggle('plain', p.id === null);
      line.hidden = false;
      tag.hidden = true;
      timer = window.setTimeout(hide, readingMs(`${p.name} ${p.how}`));
    },
  };
}
