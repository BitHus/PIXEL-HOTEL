// K1 slice 5 THE COMMISSION BOARD (3D): a notice-board prop beside the tavern's guest door (fixed scenery: no build cell, never lost;
// tap it), the Commission board panel (three cards, stacked on a phone, three across on PC, Hand in / Hand in all) and the Menu tile
// (main.ts adds it with open()). Every number comes from the GameAPI (getCommissionBoard, handInCommission, handInAllCommissions);
// the rules are shared/src/commissions.ts.
import { guideEvent } from '../game/guideEvents3d.ts';
import * as THREE from 'three';
import { clawPouchFullText, doorZoneRect, type CommissionBoard, type GameAPI, type Room } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { attachItemTip, tipItem } from '../../ui/itemTip.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { box, cyl, U } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { BOARD_HOW, boardClosedText, boardDayLine, cardPay, cardState, cardTitle, handInToast, refusalText } from './commissionText.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Commissions3dHooks {
  api: GameAPI;
  store: TavernStore;
  panels: Panels;
  toast: Toast;
  scene: THREE.Scene;
  /** The bag changed (things handed in). */
  bagChanged?(): void;
}

const tz = (): number => new Date().getTimezoneOffset();

/** The island's grass lies this far below the tavern floor (world.ts outside group). */
const BOARD_GROUND = 0.65;

/** The board prop: two posts, a plank board with a little roof and three pinned notes. Floor level at y 0 (its feet in the grass below), its face toward +z (the camera). */
function buildBoardProp(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'commission-board';
  // TC19-4 (artist 19 Dec): it stands outside the cut-away front wall, where the grass lies BOARD_GROUND below the floor: the posts go
  // down into it on a flat stone each (they stopped at floor height and the board read as a floating panel).
  for (const x of [-0.42, 0.42]) {
    box(g, 0.1, 1.15 + BOARD_GROUND, 0.1, 'oak', x, -BOARD_GROUND, 0);
    box(g, 0.24, 0.07, 0.24, 'tan', x, -BOARD_GROUND - 0.02, 0, 0.02);
  }
  box(g, 0.86, 0.6, 0.06, 'walnut', 0, 0.42, 0.02);
  box(g, 1.0, 0.08, 0.22, 'rust', 0, 1.08, 0.02);
  const notes: [number, number, 'cream' | 'sand' | 'butter'][] = [
    [-0.24, 0.52, 'cream'],
    [0.02, 0.6, 'sand'],
    [0.26, 0.5, 'butter'],
  ];
  for (const [x, y, c] of notes) {
    box(g, 0.2, 0.26, 0.02, c, x, y, 0.06, 0.005);
    cyl(g, 0.02, 0.02, 0.02, 'crimson', x, y + 0.22, 0.075, 6).rotation.x = Math.PI / 2;
  }
  // L5: ten parts, one draw call (lite merge: one palette material + a coarse shadow proxy; room/mergeStatic.ts).
  mergeStatic(g, { lite: true });
  return g;
}

/** Cells between the doorway's right edge and the board (was 0.7: the board stood in front of the arriving avatar). */
const BOARD_DOOR_GAP = 1.8;

export function setupCommissions3d(ui: HTMLElement, h: Commissions3dHooks) {
  const { api, store, panels, toast } = h;
  const shell = panelShell(ui, 'commission-panel', 'Commission board');
  const head = el('div', 'catalog-sub commission-day');
  const cards = el('div', 'renown-cards commission-cards');
  const all = el('button', 'btn commission-all', 'Hand in all');
  all.type = 'button';
  const how = el('div', 'catalog-sub commission-how', BOARD_HOW);
  attachItemTip(cards, ui);
  shell.body.append(head, cards, all, how);
  panels.add('commissions', shell.el);

  let prop: THREE.Group | null = null;

  const draw = (b: CommissionBoard): void => {
    if (!b.open) {
      head.textContent = boardClosedText(b.fromRank);
      cards.replaceChildren();
      all.hidden = true;
      return;
    }
    head.textContent = boardDayLine(b);
    all.hidden = false;
    all.disabled = !b.cards.some((c) => c.refusal === null);
    cards.replaceChildren(
      ...b.cards.map((c) => {
        const card = el('div', `renown-card commission-card${c.filled ? ' done' : ''}`);
        tipItem(card, c.item);
        const btn = el('button', 'btn small commission-in', c.filled ? 'Done' : 'Hand in');
        btn.type = 'button';
        btn.disabled = c.refusal !== null;
        btn.addEventListener('click', () => void handOne(c.slot));
        card.append(el('div', 'catalog-name', cardTitle(c)), el('div', 'catalog-sub', cardPay(c)), el('div', 'renown-unlock', c.refusal === 'short' ? refusalText('short', c.have, c.qty)! : cardState(c)), btn);
        return card;
      }),
    );
  };

  async function refresh(): Promise<void> {
    draw(await api.getCommissionBoard(tz()));
  }

  async function after(gems: number, renown: number, tickets = 0, tokensLost = 0): Promise<void> {
    // AD7 #9: a full claw token pouch is said in the same toast.
    toast(tokensLost > 0 ? `${handInToast(gems, renown, tickets)} ${clawPouchFullText(tokensLost)}` : handInToast(gems, renown, tickets));
    h.bagChanged?.();
    await store.refresh();
    await refresh();
  }

  async function handOne(slot: number): Promise<void> {
    const r = await api.handInCommission(slot, tz());
    if ('refused' in r) {
      toast(refusalText(r.refused) ?? 'That cannot be handed in now.');
      return refresh();
    }
    await after(r.gems, r.renown, r.tickets, r.tokensLost);
  }

  all.addEventListener('click', () =>
    void api.handInAllCommissions(tz()).then(async (r) => {
      if (r.slots.length === 0) {
        toast('Nothing to hand in yet.');
        return refresh();
      }
      await after(r.gems, r.renown, r.tickets, r.tokensLost);
    }),
  );

  store.onChange(() => {
    if (panels.open === 'commissions') void refresh();
  });

  return {
    open(): void {
      void refresh().then(() => {
        panels.show('commissions');
        guideEvent('board_opened');
      });
    },
    /** Places the board prop beside the guest door of the tavern (call on entering the tavern; null hides it). */
    place(room: Room | null): void {
      if (prop) {
        h.scene.remove(prop);
        prop.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        prop = null;
      }
      if (!room) return;
      const dz = doorZoneRect(room);
      prop = buildBoardProp();
      // Just outside the floor's bottom edge, right of the doorway, facing the room's front (the camera side). I2: BOARD_DOOR_GAP cells clear of
      // the doorway, so the avatar arriving in the door zone (a new game's first view) is never hidden behind the board.
      prop.position.set((dz.x + dz.w) / U + BOARD_DOOR_GAP, 0, (dz.y + dz.h) / U + 0.3);
      h.scene.add(prop);
    },
    /** True (and the panel opens) when the ray hits the board prop. */
    tap(ray: THREE.Raycaster): boolean {
      if (!prop || ray.intersectObject(prop, true).length === 0) return false;
      this.open();
      return true;
    },
  };
}
