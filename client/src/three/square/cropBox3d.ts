// FV13 THE CROP BOX at The Seed Barrow: the section on top of the stall panel (this week's crops with your bag counts, what it pays,
// a Hand in button, next week's crops). No rules here: farmOrders.ts through GameAPI getCropBox / handInCropBox.
import type { FarmBoxView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import './boardPanel3d.css';

export interface CropBoxHooks {
  cropBox(): Promise<FarmBoxView | null>;
  handInCropBox(): Promise<{ seedName: string; seeds: number; renown: number; giftName: string | null } | null>;
  toast(text: string): void;
}

/** The thank-you toast of a hand-in (pure text, tested). */
export function cropBoxThanksText(r: { seedName: string; seeds: number; renown: number; giftName: string | null }): string {
  const gift = r.giftName ? ` and a ${r.giftName}` : '';
  return `Crop box handed in! ${r.seeds} x ${r.seedName}, ${r.renown} renown${gift}.`;
}

/** What the box pays, in words. */
export function cropBoxPayText(v: Pick<FarmBoxView, 'seedName' | 'seeds' | 'renown' | 'giftName'>): string {
  const gift = v.giftName ? `, and a ${v.giftName}` : '';
  return `In thanks: ${v.seeds} x ${v.seedName}, ${v.renown} renown${gift}.`;
}

/** The section, or null while the box is not offered. `redraw` runs after a hand-in (the stall's counts change). */
export async function cropBoxSection(h: CropBoxHooks, redraw: () => void): Promise<HTMLElement | null> {
  const v = await h.cropBox();
  if (!v) return null;
  const box = el('div', 'crop-box');
  const next = v.next.length > 0 ? [el('p', 'stall-next', `Next week: ${v.next.join(', ')}.`)] : [];
  if (v.done) {
    box.append(el('h3', 'stall-sub', 'Crop box this week'), el('p', 'sb-note', 'Handed in. Thank you, see you next week!'), ...next);
    return box;
  }
  const reqs = el('div', 'sb-reqs');
  for (const a of v.ask) {
    const row = el('div', a.have >= a.qty ? 'sb-req ok' : 'sb-req');
    row.append(el('span', 'sb-req-name', `${a.qty} x ${a.name}`), el('span', 'sb-req-have', `You have ${a.have}`));
    reqs.appendChild(row);
  }
  const btn = el('button', 'btn sb-handin', 'Hand in the box') as HTMLButtonElement;
  btn.type = 'button';
  btn.disabled = !v.canHandIn;
  btn.style.minHeight = '44px';
  btn.onclick = async () => {
    btn.disabled = true;
    const r = await h.handInCropBox();
    h.toast(r ? cropBoxThanksText(r) : 'You do not have every crop yet.');
    redraw();
  };
  box.append(
    el('h3', 'stall-sub', 'Crop box this week'),
    el('p', 'sb-note', 'Grow these on your land and bring a box by:'),
    reqs,
    el('p', 'sb-note sb-pay', cropBoxPayText(v)),
    btn,
    ...next,
  );
  return box;
}
