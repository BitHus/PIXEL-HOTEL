// ST3-5 SLOT GRAMMAR (R17): ONE DOM builder for an item slot (frame, rank border, icon, state marks top-left, rank pip top-right,
// count bottom-right, 44 px touch target). Styles: ui/slot.css. Logic: ui/slotModel.ts. Callers keep their own click handlers
// and extra classes (the bag keeps inv3d-cell / inv3d-slot for sizing and tests).

import type { Rank } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { setRank } from './rank.ts';
import { slotCountText, slotLabel, slotShowsPip } from './slotModel.ts';
import './slot.css';

export interface SlotOptions {
  /** Extra classes (the caller's own). */
  cls?: string;
  /** Icon url; null = an empty slot. */
  icon: string | null;
  rank?: Rank | null;
  count?: number;
  /** Show a count of 1 too (materials). */
  alwaysCount?: boolean;
  /** Item name: sets the aria-label and title. */
  name?: string;
  /** Overrides the label when the caller has its own (e.g. 'Hotbar 2: empty'). */
  label?: string;
  /** Top-left state marks (ribbon, heart, check), already built. */
  marks?: HTMLElement[];
  /** A small text in the top-left corner (a hotbar number). */
  key?: string;
}

/** Builds a slot button. The rank class (the border colour) goes through setRank. */
export function buildSlot(o: SlotOptions): HTMLButtonElement {
  const root = el('button', `slot ${o.cls ?? ''}`.trim());
  root.type = 'button';
  const filled = o.icon !== null;
  if (filled) {
    const icon = el('img', 'slot-icon');
    icon.src = o.icon as string;
    icon.alt = '';
    icon.draggable = false;
    root.append(icon);
    setRank(root, null, o.rank ?? null);
  } else root.classList.add('empty');
  const label = o.label ?? (o.name !== undefined ? slotLabel(o.name, o.count ?? 0, o.rank) : undefined);
  if (label !== undefined) {
    root.setAttribute('aria-label', label);
    root.title = label;
  }
  if (o.key !== undefined) root.append(el('span', 'slot-key', o.key));
  if (o.marks && o.marks.length > 0) {
    const m = el('span', 'slot-marks');
    m.append(...o.marks);
    root.append(m);
  }
  if (filled && slotShowsPip(o.rank)) root.append(el('span', 'slot-pip'));
  const n = slotCountText(o.count ?? 0, o.alwaysCount);
  if (filled && n !== '') root.append(el('span', 'slot-n', n));
  return root;
}
