// LANTERN GLASS (C1 INSPECT): the second hand tool beside the Lantern Eye. While it is ON a tap (phone) or a click (PC; hover shows the same
// card) on any thing in the 3D room opens a small info card instead of using it: a piece, a plant, a block, a guest with an order, a door.
// Toggle: the round pill beside the Lantern Eye, or the key I (PC: hold Alt = on while held). Escape or the pill again turns it off.
// The card itself is built by the pure shared/src/inspect.ts; this file only picks the thing under the pointer and draws the card.
// The input router asks `on()` (press and hold then leave the world alone) and calls `tap(at)` first on a tap (true = taken).
import type * as THREE from 'three';
import {
  BAR_PATIENCE_MS, GUEST_PATIENCE_MS, blockStack, getFurnitureType, inspectCard, plantInCell, readyInMs, seatComfort,
  type FurnitureItem, type InspectCard, type InspectThing, type Point, type Room, type TavernView,
} from '@pixel-hotel/shared';
import { itemLinks } from '../../ui/itemLinks.ts';
import { openItemCard } from '../../ui/itemCard.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import { freeArea } from '../core/freeArea.ts';
import { HUD_ICON } from '../core/hudIcons.ts';
import './lanternGlass3d.css';

const CARD_W = 232;
const CARD_H_GUESS = 150;
const HOVER_MS = 90;

export interface GlassHooks {
  ui: HTMLElement;
  canvas: HTMLElement;
  rayAt(s: Point): THREE.Raycaster;
  view: {
    room: Room;
    items: readonly FurnitureItem[];
    pick(ray: THREE.Raycaster): FurnitureItem | null;
    pickDoor(ray: THREE.Raycaster): string | null;
  };
  /** The block and plant pickers of blockPlay3d (blocks.blocks.pick, blocks.plants.pick). */
  pickBlock(ray: THREE.Raycaster): { c: number; r: number } | null;
  pickPlant(ray: THREE.Raycaster): { c: number; r: number } | null;
  /** The guest under a forgiving tap (forgive.choose), or null. */
  pickGuest(at: Point): number | null;
  /** The tavern's view while in the tavern (guests), else null. */
  tavern(): TavernView | null;
  now?(): number;
}

/** Turns a door id into words ("tavern_to_cellar" -> "Tavern to cellar"). */
function doorName(id: string): string {
  const s = id.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function setupLanternGlass3d(h: GlassHooks) {
  const now = h.now ?? Date.now;
  let on = false;
  let altHeld = false;
  let pinned = false;
  let lastHover = 0;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hud3d-pill lantern-btn glass-btn';
  button.title = 'Lantern Glass: tap a thing to see what it is (key I)';
  button.setAttribute('aria-label', 'Lantern Glass: tap a thing to see what it is');
  button.setAttribute('aria-pressed', 'false');
  button.append(pixelIcon(HUD_ICON.glass));

  const card = document.createElement('div');
  card.className = 'ui-panel glass-card';
  card.hidden = true;
  h.ui.appendChild(card);

  const links = {
    madeFrom: (id: string) => itemLinks(id).madeFrom.map((l) => l.text),
    foundIn: (id: string) => itemLinks(id).foundIn.map((l) => l.text),
  };

  const active = (): boolean => on || altHeld;
  const hide = (): void => {
    card.hidden = true;
    pinned = false;
  };
  const setOn = (v: boolean): void => {
    on = v;
    button.classList.toggle('on', v);
    button.setAttribute('aria-pressed', String(v));
    h.canvas.classList.toggle('glass-on', active());
    if (!active()) hide();
  };

  /** What is under a screen point, as an InspectThing (null = nothing to say). */
  function thingAt(at: Point): InspectThing | null {
    const room = h.view.room;
    const ray = h.rayAt(at);
    const t = h.tavern();
    const gid = h.pickGuest(at);
    if (gid !== null && t) {
      const g = t.guests.find((x) => x.id === gid);
      if (g) {
        const max = g.kind2 === 'bar' ? BAR_PATIENCE_MS : GUEST_PATIENCE_MS;
        return { kind: 'guest', order: g.order ? { item: g.order.item, price: g.order.price } : null, patienceFrac: Math.max(0, Math.min(1, (g.patienceMs ?? max) / max)), craved: g.order?.craved !== undefined };
      }
    }
    const plantCell = h.pickPlant(ray);
    if (plantCell) {
      const p = plantInCell(room, plantCell.c, plantCell.r);
      if (p) return { kind: 'plant', seed: p.seed, readyInMs: readyInMs(p, now()), ...(p.with ? { spliced: p.with } : {}) };
    }
    const item = h.view.pick(ray);
    if (item) {
      const type = getFurnitureType(item.typeId);
      if (type.sittable && type.seats.length > 0) {
        const comfort = seatComfort(h.view.items, item.roomId ?? h.view.room.id, { uid: item.uid, tableUid: item.uid, x: item.x, y: item.y });
        return { kind: 'seat', typeId: item.typeId, comfort };
      }
      return { kind: 'item', id: item.typeId, copies: h.view.items.filter((i) => i.typeId === item.typeId).length };
    }
    const cell = h.pickBlock(ray);
    if (cell) {
      const stack = blockStack(room, cell.c, cell.r);
      const top = stack[stack.length - 1];
      if (top) return { kind: 'block', id: top.id, stack: stack.length };
    }
    const door = h.view.pickDoor(ray);
    if (door) return { kind: 'door', label: doorName(door) };
    return null;
  }

  function show(c: InspectCard, at: Point, interactive: boolean): void {
    card.replaceChildren();
    const head = document.createElement('div');
    head.className = 'glass-head';
    const name = c.rank ? rarityNameEl(c.title, c.rank, 'div') : Object.assign(document.createElement('div'), { textContent: c.title });
    name.classList.add('glass-name');
    head.append(name);
    card.append(head);
    for (const l of c.lines) {
      const row = document.createElement('div');
      row.className = `glass-row${l.tone ? ` ${l.tone}` : ''}`;
      const k = document.createElement('span');
      k.className = 'glass-k';
      k.textContent = l.label;
      const v = document.createElement('span');
      v.className = 'glass-v';
      v.textContent = l.text;
      row.append(k, v);
      card.append(row);
    }
    if (interactive && c.itemId) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'btn glass-more';
      more.textContent = 'More';
      more.addEventListener('click', () => {
        openItemCard(h.ui, c.itemId!);
        hide();
      });
      card.append(more);
    }
    card.style.pointerEvents = interactive ? 'auto' : 'none';
    card.hidden = false;
    // Place beside the point, inside the free area (never over the hotbar or the top bar).
    const fa = freeArea(window.innerWidth, window.innerHeight);
    const w = Math.min(CARD_W, fa.w);
    const hgt = card.offsetHeight || CARD_H_GUESS;
    const x = Math.min(fa.x + fa.w - w, Math.max(fa.x, at.x + 14));
    const y = Math.min(fa.y + fa.h - hgt, Math.max(fa.y, at.y - hgt - 10 < fa.y ? at.y + 14 : at.y - hgt - 10));
    card.style.width = `${w}px`;
    card.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }

  // The pill: tap = on / off.
  button.addEventListener('click', () => setOn(!on));
  button.addEventListener('contextmenu', (e) => e.preventDefault());

  const typing = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  };
  window.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if ((e.key === 'i' || e.key === 'I') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) setOn(!on);
    else if (e.key === 'Alt' && !altHeld) {
      altHeld = true;
      h.canvas.classList.add('glass-on');
    } else if (e.key === 'Escape' && (on || !card.hidden)) {
      setOn(false);
      hide();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key !== 'Alt') return;
    altHeld = false;
    if (!active()) {
      h.canvas.classList.remove('glass-on');
      hide();
    }
  });
  window.addEventListener('blur', () => {
    altHeld = false;
    if (!on) hide();
  });

  // PC hover shows the same card (never pinned; a click pins it with a More button).
  h.canvas.addEventListener('pointermove', (e) => {
    if (!active() || e.pointerType !== 'mouse' || pinned || e.buttons !== 0) return;
    const t = performance.now();
    if (t - lastHover < HOVER_MS) return;
    lastHover = t;
    const at = { x: e.clientX, y: e.clientY };
    const thing = thingAt(at);
    const c = thing ? inspectCard(thing, links) : null;
    if (c) show(c, at, false);
    else card.hidden = true;
  });

  return {
    button,
    /** True while the glass is on: a press leaves the world alone (no punch, no walk). */
    on: active,
    /** A tap at a screen point. True = the glass took it (the card shows, or closes). */
    tap(at: Point): boolean {
      if (!active()) return false;
      const thing = thingAt(at);
      const c = thing ? inspectCard(thing, links) : null;
      if (!c) {
        hide();
        return true;
      }
      pinned = true;
      show(c, at, true);
      return true;
    },
    setOn,
    /** The room changed: close the card. */
    closeCard: hide,
  };
}

export type LanternGlass3d = ReturnType<typeof setupLanternGlass3d>;
