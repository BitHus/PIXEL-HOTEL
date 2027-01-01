// BUILD HELPERS (H3, wave D-HB): the "Pieces" list of 3D build mode. A button (build mode only) opens a small list of every piece placed in
// this room: icon, name and count, grouped by type (piecesGroup.ts). A tap on a row eases the camera to the piece and selects it (build3d.ts
// does both: `select`); a type with several pieces cycles through them on every tap ("2/3"). Find the lost lantern.
// CS4 (castle square on): one quiet link at the bottom, "More at the square" (Travel to the stalls; re-order from here is owner CQ1).
import { getFurnitureType, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { furnitureIconUrl } from '../../ui/itemIcon.ts';
import { groupPieces, nextPiece } from './piecesGroup.ts';
import './piecesList3d.css';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

export interface PiecesListHooks {
  room(): Room;
  items(): readonly FurnitureItem[];
  wallCovered(uid: number): boolean;
  /** Eases the camera to the piece and selects it. */
  select(uid: number): void;
  /** CS4: leave build mode and go to the castle square (absent = no link: the square is off). */
  toSquare?(): void;
}

export interface PiecesList {
  /** The Pieces button (shown in build mode only). */
  readonly button: HTMLButtonElement;
  readonly open: boolean;
  setBuild(on: boolean): void;
  close(): void;
  /** The items changed: redraws an open list. */
  refresh(): void;
}

export function createPiecesList(parent: HTMLElement, hooks: PiecesListHooks): PiecesList {
  const button = el('button', 'pieces-btn');
  button.type = 'button';
  button.hidden = true;
  const word = el('span', 'pieces-word', 'Pieces');
  button.append(el('span', 'pieces-glyph', '☰'), word);
  button.setAttribute('aria-label', 'Pieces: every piece in this room');
  const box = el('div', 'pieces-list ui-panel');
  box.hidden = true;
  const head = el('div', 'pieces-head');
  const title = el('span', 'pieces-title', 'Pieces in this room');
  const x = el('button', 'pieces-x', '✕');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close the list');
  head.append(title, x);
  const body = el('div', 'pieces-body');
  box.append(head, body);
  parent.append(button, box);

  let isOpen = false;
  /** The piece last jumped to, per type (the cycle). */
  const last = new Map<string, number>();
  const covered = new Set<number>();

  const updateCovered = () => {
    const room = hooks.room().id;
    const previous = new Set(covered);
    covered.clear();
    for (const piece of hooks.items()) {
      if (piece.roomId !== room || !hooks.wallCovered(piece.uid)) continue;
      covered.add(piece.uid);
      if (!previous.has(piece.uid)) last.delete(piece.typeId);
    }
    const label = covered.size ? `Pieces · ${covered.size} hidden` : 'Pieces';
    if (word.textContent === label) return;
    word.textContent = label;
    button.setAttribute('aria-label', covered.size ? label : 'Pieces: every piece in this room');
  };

  const draw = (): void => {
    const groups = groupPieces(hooks.items(), hooks.room().id, covered);
    title.textContent = `Pieces in this room (${groups.reduce((n, g) => n + g.uids.length, 0)})`;
    body.replaceChildren();
    if (groups.length === 0) body.append(el('div', 'pieces-empty', EMPTY_LINES.pieces));
    for (const g of groups) {
      const row = el('button', 'pieces-row');
      row.type = 'button';
      // LOOK 21 DEC: a stripe in the rank colour, only from rare up, so a special piece stands out in the list.
      const rank = getFurnitureType(g.typeId).rank;
      if (rank !== 'common') row.classList.add('pieces-rank', `rank-${rank}`);
      const img = el('img', 'pieces-icon');
      img.src = furnitureIconUrl(g.typeId);
      img.alt = '';
      const at = last.get(g.typeId);
      const idx = at === undefined ? -1 : g.uids.indexOf(at);
      const count = g.uids.length > 1 ? (idx >= 0 ? `${idx + 1}/${g.uids.length}` : `×${g.uids.length}`) : '';
      const badge = el('span', 'pieces-count', count);
      if (g.hidden) {
        if (count) badge.append(el('br'));
        badge.append(`${g.hidden} hidden`);
      }
      const iconBox = el('span', 'pieces-iconbox');
      iconBox.append(img);
      row.append(iconBox, el('span', 'pieces-name', g.name), badge);
      row.addEventListener('click', () => {
        const uid = nextPiece(g, at ?? null);
        last.set(g.typeId, uid);
        hooks.select(uid);
        // The list gets out of the way (a phone screen is small); the count shows where the cycle stands next time.
        setOpen(false);
      });
      body.append(row);
    }
    if (hooks.toSquare) {
      const more = el('button', 'pieces-more', 'More at the square');
      more.type = 'button';
      more.addEventListener('click', () => {
        setOpen(false);
        hooks.toSquare?.();
      });
      body.append(more);
    }
  };
  const setOpen = (on: boolean): void => {
    isOpen = on;
    box.hidden = !on;
    button.classList.toggle('on', on);
    button.setAttribute('aria-expanded', String(on));
    if (on) {
      updateCovered();
      draw();
      if (covered.size) body.scrollTop = 0;
    }
  };
  button.addEventListener('click', () => setOpen(!isOpen));
  x.addEventListener('click', () => setOpen(false));
  window.addEventListener('keydown', (e) => {
    if (isOpen && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation(); // The build toggle also listens on window in capture.
      setOpen(false);
    }
  }, { capture: true });

  return {
    button,
    get open() {
      return isOpen;
    },
    setBuild(on) {
      button.hidden = !on;
      if (on) updateCovered();
      else setOpen(false);
    },
    close: () => setOpen(false),
    refresh() {
      if (!button.hidden) updateCovered();
      if (isOpen) draw();
    },
  };
}
