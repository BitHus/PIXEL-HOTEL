// G2-2 TAPPABLE PIECES (ROADMAP G2-2, docs/ART-ISLAND-LOOKS.md item 10): a press on an island piece (a lantern post, the woodpile, the
// reeds) while the avatar stands near it opens a small Lantern Dark card (the landmark card's look: name, one line, a hint) that stands
// over the piece. Flower patches never take a press (they are everywhere: a tap there must stay a walk). A second press on the piece whose
// card is open passes through (walk or punch as always); the card closes on Close, Escape or walking away. Look only: no rule, no save.
import * as THREE from 'three';
import { realmPiecesStanding, type RealmGrid } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { Screen } from '../core/input.ts';
import { pickLandmarkOnScreen } from './landmarkPlan.ts';
import './realmLandmarks3d.css';

/** The card opens only for a piece within this many columns of the avatar (Chebyshev). */
export const PIECE_NEAR = 5;
/** An open card closes when the avatar is this far from its piece. */
export const PIECE_CARD_AWAY = 8;
/** A press within this many CSS px of the piece's middle on screen picks it. */
export const PIECE_TAP_PX = 30;

type Standing = ReturnType<typeof realmPiecesStanding>[number];

/** The card of a piece kind (null = the kind takes no press). Short lines (phone width). */
export function pieceCard(kind: string): { title: string; line: string; hint: string; y: number } | null {
  switch (kind) {
    case 'lantern_post':
      return { title: 'Lantern post', line: 'This roadside light is decoration. You cannot light or collect it.', hint: 'For Path pride, pave from the island centre to the red poppies.', y: 1.3 };
    case 'woodpile':
      return { title: 'Woodpile', line: 'These stacked logs are decoration. You cannot take them.', hint: 'Chop a tree for your own wood.', y: 0.4 };
    case 'reeds':
      return { title: 'Reeds', line: 'These reeds are decoration. You cannot harvest this patch.', hint: 'Cast a line in the water nearby.', y: 0.7 };
    default:
      return null;
  }
}

/** The pieces a press may pick: kinds with a card, within PIECE_NEAR of the feet. Pure. */
export function tappablePieces(list: readonly Standing[], feet: { x: number; z: number }): Standing[] {
  return list.filter((p) => pieceCard(p.kind) !== null && Math.max(Math.abs(p.x + 0.5 - feet.x), Math.abs(p.z + 0.5 - feet.z)) <= PIECE_NEAR);
}

export interface RealmPieceTapHooks {
  ui: HTMLElement;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  grid(): RealmGrid | null;
}

const CARD_EDGE = 8;
/** Below the top bar AND the guide chip under it (a 64 px top let the title slide under 'To the tavern'). */
const CARD_TOP = 112;

export function createRealmPieceTap3d(h: RealmPieceTapHooks) {
  const card = el('div', 'rl3d-landmark rl3d-piece ui-panel');
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Piece');
  const title = el('h2', 'rl3d-landmark-title plate');
  const line = el('p', 'rl3d-landmark-line');
  const hint = el('p', 'rl3d-landmark-status');
  const close = el('button', 'btn rl3d-landmark-close', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => shut());
  const head = el('div', 'rl3d-landmark-head');
  head.append(title, close);
  card.append(head, line, hint);
  h.ui.append(card);
  const v = new THREE.Vector3();
  let open: { p: Standing; y: number } | null = null;
  let cacheGrid: RealmGrid | null = null;
  let cacheList: Standing[] = [];
  const keys = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && open) shut();
  };
  addEventListener('keydown', keys);

  function shut(): void {
    open = null;
    card.hidden = true;
  }

  function standing(): Standing[] {
    const g = h.grid();
    if (g !== cacheGrid) {
      cacheGrid = g;
      cacheList = g ? realmPiecesStanding(g) : [];
    }
    return cacheList;
  }

  function place(): void {
    if (!open) return;
    const p = h.toScreen(v.set(open.p.x + 0.5, open.p.y + open.y + 0.5, open.p.z + 0.5));
    const w = card.offsetWidth || 260;
    const ht = card.offsetHeight || 110;
    card.style.left = `${Math.round(Math.min(Math.max(p.x, w / 2 + CARD_EDGE), Math.max(w / 2 + CARD_EDGE, innerWidth - w / 2 - CARD_EDGE)))}px`;
    card.style.top = `${Math.round(Math.min(Math.max(p.y, ht + CARD_TOP), Math.max(ht + CARD_TOP, innerHeight - CARD_EDGE)))}px`;
  }

  return {
    /** A press near a tappable piece opens its card. True = the press is taken; a press on the open piece is not. */
    press(at: Screen, feet: { x: number; z: number }): boolean {
      const list = tappablePieces(standing(), feet);
      if (list.length === 0) return false;
      const pts = list.map((p) => {
        const c = h.toScreen(v.set(p.x + 0.5, p.y + (pieceCard(p.kind)?.y ?? 0.5), p.z + 0.5));
        return { x: c.x, y: c.y, shown: true };
      });
      const i = pickLandmarkOnScreen(pts, at, PIECE_TAP_PX);
      if (i < 0) return false;
      const p = list[i]!;
      if (open && open.p === p) return false;
      const c = pieceCard(p.kind)!;
      title.textContent = c.title;
      line.textContent = c.line;
      hint.textContent = c.hint;
      open = { p, y: c.y };
      card.hidden = false;
      place();
      return true;
    },
    /** Once a frame: follows the piece on screen, closes when the avatar walked away or left the land. */
    update(feet: { x: number; z: number } | null): void {
      if (!open) return;
      if (!feet || !h.grid() || Math.max(Math.abs(open.p.x + 0.5 - feet.x), Math.abs(open.p.z + 0.5 - feet.z)) > PIECE_CARD_AWAY) return shut();
      place();
    },
    /** e2e: the open piece kind (null = none). */
    get open(): string | null {
      return open?.p.kind ?? null;
    },
    clear: shut,
    dispose(): void {
      shut();
      removeEventListener('keydown', keys);
      card.remove();
    },
  };
}

export type RealmPieceTap3d = ReturnType<typeof createRealmPieceTap3d>;
