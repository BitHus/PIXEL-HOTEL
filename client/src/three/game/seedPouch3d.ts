// FV5 SEED POUCH (docs/PLAN-FARM-REVIVAL-4DEC.md FV5): standing on a field (soil on the farm, a dirt / grass top on your land) with seeds
// in the bag shows a small pouch above the hotbar: the last seeds you used that you still own, then the most owned (shared pouchSeeds,
// SEED_POUCH_SLOTS), each a round 44 px slot with its count. A tap takes that seed in the hand (the same path as the bag's Hold); a tap
// on the seed already in the hand puts it away. The bag stays the full list. Contextual, never a permanent HUD button: it goes when you
// step off the field, over panels, the open bag, the bait tray, the crypt and the mine (fieldCard3d.css). No rules here.
import { getMaterialType, notePouchSeed, pouchSeeds, rankOf, seedFamily, SEED_FAMILY_LABEL, sortBySeedFamily, type SeedId } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { baitTrayBottom } from './baitRow.ts';

/** The device key of the recent seeds (newest first). */
export const SEED_POUCH_KEY = 'pixel-hotel.seedPouch';

const POUCH_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 4h8l-2 3c3 1 6 4 6 8 0 4-3 6-8 6s-8-2-8-6c0-4 3-7 6-8z" fill="currentColor"/><path d="M9 7h6" stroke="#181425" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="14" r="1.1" fill="#ead4aa"/><circle cx="13.5" cy="16" r="1.1" fill="#ead4aa"/><circle cx="14" cy="12.5" r="1.1" fill="#ead4aa"/></svg>';

export interface SeedPouchHooks {
  ui: HTMLElement;
  /** The bag's counts (materials). */
  counts(): Readonly<Partial<Record<string, number>>>;
  /** The block or seed in the hand now (null = none). */
  held(): string | null;
  /** Standing on a field now (a plantable surface for crops). */
  onField(): boolean;
  /** The seeds this field takes (farm soil: food crops only); absent = every seed. */
  fits?(id: SeedId): boolean;
  /** Take this seed in the hand (null = put it away). False = refused (the hook says why). */
  pick(id: SeedId | null): boolean;
}

function readRecent(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEED_POUCH_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

export function createSeedPouch3d(h: SeedPouchHooks) {
  let recent = readRecent();
  const pouch = el('div', 'ui-hud seed-pouch');
  pouch.hidden = true;
  pouch.setAttribute('aria-label', 'Seed pouch');
  const mark = el('span', 'seed-pouch-mark');
  mark.innerHTML = POUCH_SVG;
  pouch.append(mark);
  h.ui.append(pouch);
  let key = '';

  const place = (): void => {
    const bar = h.ui.querySelector<HTMLElement>('.hotbar');
    const r = bar?.getBoundingClientRect();
    const bottom = baitTrayBottom(innerHeight, r && r.height > 0 ? r.top : null);
    pouch.style.bottom = `${bottom}px`;
    // Centred, but never under the realm's Punch / Jump buttons (a 360 px phone): slide left of them.
    const w = pouch.offsetWidth;
    let left = (innerWidth - w) / 2;
    const top = innerHeight - bottom - pouch.offsetHeight;
    for (const b of h.ui.querySelectorAll<HTMLElement>('.rl3d-act, .rl3d-jump')) {
      const o = b.getBoundingClientRect();
      if (o.width === 0 || o.bottom < top || o.top > innerHeight - bottom) continue;
      if (left + w > o.left - 8) left = Math.max(8, o.left - 8 - w);
    }
    pouch.style.left = `${Math.round(left)}px`;
  };

  const draw = (list: { id: SeedId; count: number }[], held: string | null): void => {
    pouch.replaceChildren(mark);
    // SEED FAMILIES (owner 7 Dec): food seeds and block seeds never mix: grouped in family order, a thin divider between two families.
    let last = '';
    for (const s of sortBySeedFamily(list, (x) => x.id)) {
      const fam = seedFamily(s.id);
      if (last !== '' && fam !== last) {
        const d = el('span', 'seed-pouch-split');
        d.setAttribute('aria-hidden', 'true');
        d.title = SEED_FAMILY_LABEL[fam];
        pouch.append(d);
      }
      last = fam;
      const b = el('button', 'seed-pouch-slot');
      b.type = 'button';
      b.dataset.seed = s.id;
      const name = getMaterialType(s.id).name;
      const on = held === s.id;
      b.classList.toggle('on', on);
      b.style.setProperty('--seed-rank', `var(--rank-${rankOf(s.id)})`);
      b.setAttribute('aria-label', on ? `${name}, ${s.count}: in your hand. Tap to put away.` : `${name}, ${s.count}. Tap to take in your hand.`);
      b.title = name;
      const img = el('img', 'seed-pouch-icon');
      img.src = gainIconUrl(s.id);
      img.alt = '';
      b.append(img, el('span', 'seed-pouch-count', String(s.count)));
      b.addEventListener('click', () => {
        if (h.held() === s.id) h.pick(null);
        else h.pick(s.id);
        tick();
      });
      pouch.append(b);
    }
  };

  /** Re-read the field, the bag and the hand (cheap; redraws only on a change). */
  function tick(): void {
    const field = h.onField();
    const list = field ? pouchSeeds(recent, h.counts(), undefined, h.fits) : [];
    const held = h.held();
    const k = list.length === 0 ? '' : `${held}|${list.map((s) => `${s.id}:${s.count}`).join(',')}`;
    if (k === key) return;
    key = k;
    if (k === '') {
      pouch.hidden = true;
      return;
    }
    draw(list, held);
    pouch.hidden = false;
    place();
  }
  setInterval(tick, 250);
  addEventListener('resize', () => !pouch.hidden && place());

  return {
    tick,
    /** A seed went into the hand (from anywhere): it moves to the front of the pouch (device memory). */
    note(id: string | null): void {
      if (id === null) return;
      const next = notePouchSeed(recent, id);
      if (next.join() === recent.join()) return;
      recent = next;
      try {
        localStorage.setItem(SEED_POUCH_KEY, JSON.stringify(recent));
      } catch {
        /* private mode: remembered this session only */
      }
    },
  };
}

export type SeedPouch3d = ReturnType<typeof createSeedPouch3d>;
