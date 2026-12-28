// D18 FEEL PASS H12: the FIRST harvest of a new pair ('new-mix'): a card rises with a short drum roll ("A new mix..."), then says what the
// pair makes in its rank colour. 28 Dec: it also says what you REALLY got (a block mix often gives only blocks: then it never claims a seed)
// and shows ONE pair to try next, its result as a dark silhouette (shared spliceClue.ts nextMix; the Book's sheet keeps it).
// Our own form: a small Lantern Dark slate (.ui-panel) up top. Never blocks a tap (pointer-events none). Look and sound only.
// Reduced motion: no rise or pop, the name just shows after the roll.
import { CARD_MAX_MS, getMaterialType, isBlockId, type MaterialId, type MixHarvest, type NextMix, PALETTE, RANK_COLORS, rankOf, seedProduct, shortTextMs } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { audio3d } from '../audio/audio3d.ts';
import { reducedMotion } from '../core/particles3d.ts';
import { SPLICE_FADE_MS, SPLICE_HOLD_MS, SPLICE_ROLL_MS } from '../fx/feelPass.ts';
import './spliceCard.css';

export interface DiscoveryText {
  /** The thing the card names and pictures: the seed, or its block when no seed came. */
  id: MaterialId;
  name: string;
  /** What this harvest really gave. */
  got: string;
  /** Only when no seed came: how to get one. */
  how: string | null;
}

const nameOf = (id: string): string => getMaterialType(id as MaterialId).name;

/** The honest words of a discovery. Pure. */
export function discoveryText(m: MixHarvest): DiscoveryText {
  const own = m.item !== null && isBlockId(m.item) && m.item === seedProduct(m.result);
  const goods = m.item && m.qty > 0 ? (own ? `${m.qty} block${m.qty > 1 ? 's' : ''}` : `${m.qty} ${nameOf(m.item).toLowerCase()}`) : null;
  if (m.seeds > 0) return { id: m.result, name: nameOf(m.result), got: `You got ${m.seeds} seed${m.seeds > 1 ? 's' : ''}${goods ? ` and ${goods}` : ''}.`, how: null };
  if (m.item && goods && own) return { id: m.item, name: nameOf(m.item), got: `You got ${goods}, no seed yet.`, how: 'Break one for a chance at its seed.' };
  return { id: m.result, name: nameOf(m.result), got: 'You know this mix now.', how: null };
}

const el = (cls: string, text = ''): HTMLElement => {
  const d = document.createElement('div');
  d.className = cls;
  d.textContent = text;
  return d;
};
const picture = (id: string, dark = false): HTMLElement => {
  const box = el(dark ? 'book-icon book-silhouette' : 'book-icon');
  const img = document.createElement('img');
  img.alt = '';
  img.src = materialIconUrl(id as MaterialId);
  box.append(img);
  return box;
};

let showing: HTMLElement | null = null;

/** What the pair to try still lacks ('' = both seeds are in the bag). Pure. */
export const missingText = (missing: readonly string[]): string => (missing.length ? `You still need: ${missing.map(nameOf).join(' and ')}` : '');

/** Shows the card (one at a time: a second discovery replaces the first). `next` = the pair to try next; it may arrive during the roll. */
export function showSpliceCard(parent: HTMLElement, d: DiscoveryText, next: Promise<NextMix | null>): void {
  showing?.remove();
  const rank = rankOf(d.id);
  // Tester 18 Dec: the common rank colour (dark brown) is unreadable on the dark slate; common names show in light parchment.
  const color = rank === 'common' ? PALETTE[2]! : (PALETTE[RANK_COLORS[rank]] ?? PALETTE[2]!);
  const still = reducedMotion();
  const card = el('ui-panel splice-card');
  card.setAttribute('role', 'status');
  const kicker = el('splice-card-kicker', 'A new mix...');
  const name = el('splice-card-name', '?');
  name.style.color = color;
  card.append(kicker, name);
  parent.appendChild(card);
  showing = card;
  audio3d.feel('roll');
  if (!still) {
    card.animate([{ translate: '0 16px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 220, easing: 'ease-out' });
    name.animate([{ opacity: 0.35 }, { opacity: 1 }, { opacity: 0.35 }], { duration: 180, iterations: Math.ceil(SPLICE_ROLL_MS / 180) });
  }
  let idea: NextMix | null = null;
  void next.then((n) => { idea = n; }, () => {});
  window.setTimeout(() => {
    if (showing !== card) return;
    kicker.textContent = 'New mix found!';
    name.textContent = d.name;
    const head = el('splice-card-head');
    const words = el('splice-card-words');
    words.append(kicker, name, el('splice-card-got', d.got));
    if (d.how) words.append(el('splice-card-got', d.how));
    head.append(picture(d.id), words);
    card.replaceChildren(head);
    let text = `${d.name} ${d.got} ${d.how ?? ''}`;
    if (idea) {
      const { a, b, result, missing } = idea;
      const row = el('splice-card-row');
      row.append(picture(a), el('splice-card-sign', '+'), picture(b), el('splice-card-sign', '='), picture(seedProduct(result), true));
      const tip = `Try next: ${nameOf(a)} + ${nameOf(b)}`;
      const foot = el('splice-card-next');
      foot.append(row, el('splice-card-tip', tip));
      const need = missingText(missing);
      if (need) foot.append(el('splice-card-tip', need));
      card.append(foot);
      text += ` ${tip} ${need}`;
    }
    if (!still) name.animate([{ scale: '0.6' }, { scale: '1.2' }, { scale: '1' }], { duration: 260, easing: 'ease-out' });
    window.setTimeout(() => {
      if (showing !== card) return;
      if (still) card.remove();
      else card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SPLICE_FADE_MS, fill: 'forwards' }).onfinish = () => card.remove();
      showing = null;
    }, Math.max(SPLICE_HOLD_MS, shortTextMs(text, CARD_MAX_MS)));
  }, SPLICE_ROLL_MS);
}
