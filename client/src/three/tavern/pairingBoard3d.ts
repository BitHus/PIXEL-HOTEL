import { PAIRINGS, type MaterialId, type MenuRowView, type SeenMap } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { cravingLine, pairingsLine } from './commissionText.ts';
import { pairingBoard, type PairingKitchen } from './pairingBoard.ts';
import './pairingBoard3d.css';

export function updatePairings(host: HTMLElement, seen: SeenMap, rows: readonly MenuRowView[], kitchen: PairingKitchen): void {
  const pairs = pairingBoard(seen, rows, kitchen);
  const key = JSON.stringify(pairs);
  if (host.dataset.pairs === key) return;
  host.dataset.pairs = key;
  if (!pairs.length) {
    host.replaceChildren(el('div', 'catalog-sub', pairingsLine([], PAIRINGS.length)));
    return;
  }
  let fold = host.querySelector<HTMLDetailsElement>('.pairing-list');
  if (!fold) {
    fold = el('details', 'pairing-list');
    fold.append(el('summary'), el('div', 'catalog-sub', 'Serve both to one group for up to 1 extra gem within the house bonus.'), el('div', 'pairing-rows'));
    host.replaceChildren(fold);
  }
  const stocked = pairs.filter(p => !p.hints.length).length;
  fold.querySelector('summary')!.textContent = `Pairings: ${pairs.length}/${PAIRINGS.length} found, ${stocked} on menu`;
  const list = fold.querySelector<HTMLElement>('.pairing-rows')!;
  const scroll = list.scrollTop;
  list.replaceChildren(...pairs.map(pair => {
    const row = el('div', 'pairing-row');
    for (const id of [pair.drink, pair.dish]) {
      const icon = el('img');
      icon.src = materialIconUrl(id as MaterialId);
      icon.alt = '';
      row.append(icon);
    }
    const label = el('div', 'catalog-sub');
    const status = pair.hints.length ? pair.hints.join(' ') : 'Both on the menu.';
    label.append(el('strong', '', cravingLine(pair)), el('div', '', `Served ${pair.count === 1 ? 'once' : `${pair.count} times`}. ${status}`));
    row.append(label);
    return row;
  }));
  list.scrollTop = scroll;
}
