import { getMaterialType, isMaterialId, pendingAsk, regularVisits, REGULARS_ENABLED, type Player } from '@pixel-hotel/shared';
import { el } from './dom.ts';

// Only Fenna's finds are kitchen ingredients. Thrifty cook may spare one, so this is advice.
export function cropWarning(seen: Player['seen'] | undefined, bag: Player['materials']) {
  if (!REGULARS_ENABLED || !seen || !regularVisits(seen, 'fenna_dibble')) return () => '';
  const item = pendingAsk(seen, 'fenna_dibble')?.item;
  if (!item || !isMaterialId(item) || !bag[item]) return () => '';
  return (inputs: Player['materials'], qty = 1, drink?: Player['materials']) =>
    (inputs[item] ?? 0) * qty + (drink?.[item] ?? 0) === bag[item] ? 'Last ' + getMaterialType(item).name.toLowerCase() + ' for Fenna' : '';
}

export function showCropHint(button: HTMLButtonElement, hint: string): void {
  if (!hint || button.disabled) return;
  const line = el('span', 'show-first', hint);
  line.style.cssText = 'display:block;font-size:var(--fs-sm);font-weight:normal;color:inherit';
  Object.assign(button.style, { display: 'grid', height: 'auto', whiteSpace: 'normal', overflowWrap: 'anywhere' });
  button.append(line);
}
