import { BEACH_OFFERS, getClothing, getFurnitureType, getMaterialType, stormBottleProgress, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import './beachTrade.css';

function icon(url: string): HTMLImageElement {
  const image = el('img');
  image.src = url;
  image.alt = '';
  return image;
}

/** The scene owns the gate and may dismiss the counter without a user close on departure. */
export function openBeachTrade(parent: HTMLElement, api: GameAPI, changed: () => void, close: () => void, tavern?: () => void): () => void {
  const dialog = el('dialog', 'beach-trade');
  dialog.setAttribute('aria-label', 'Nella’s beach exchange');
  const head = el('header');
  const title = el('div');
  title.append(el('h2', '', 'Nella’s counter'), el('div', 'beach-caption', 'In your bag / needed'));
  const dismiss = textButton('×', userClose, 'beach-dismiss');
  dismiss.setAttribute('aria-label', 'Close');
  head.append(title, dismiss);
  const list = el('div', 'beach-offers');
  const status = el('div', 'beach-status', 'Checking your bag…');
  status.setAttribute('role', 'status');
  const home = textButton('Return to tavern', () => {
    if (busy || closed || home.hidden || !tavern) return;
    userClose();
    tavern();
  }, 'beach-home');
  home.hidden = true;
  dialog.append(head, list, status, home);
  let closed = false;
  let busy = false;
  let unlock: ReturnType<typeof setTimeout> | undefined;

  function cleanup(): void {
    if (closed) return;
    closed = true;
    clearTimeout(unlock);
    dialog.close();
    dialog.remove();
  }

  function userClose(): void {
    if (closed) return;
    cleanup();
    close();
  }

  const offers = BEACH_OFFERS.map(({ result, cost, kind }) => {
    const clothing = kind === 'clothing';
    const name = clothing ? getClothing(result)!.name : getFurnitureType(result).name;
    const row = el('section', 'beach-offer');
    const prize = el('div', 'beach-prize');
    prize.append(icon(clothing ? clothingIconUrl(result) : furnitureIconUrl(result)));
    const swap = textButton('Swap', () => void trade(result, name), 'beach-swap');
    swap.dataset.result = result;
    swap.setAttribute('aria-label', 'Swap for ' + name);
    swap.disabled = true;
    const costs = el('div', 'beach-costs');
    const prices = (Object.entries(cost) as [MaterialId, number][]).map(([id, need]) => {
      const line = el('div', 'beach-cost');
      const amount = el('strong', '', '–/' + need);
      line.append(icon(materialIconUrl(id)), el('span', '', getMaterialType(id).name), amount);
      costs.append(line);
      return { id, need, amount };
    });
    row.append(prize, el('h3', '', name), swap, costs);
    list.append(row);
    return { row, swap, prices, ready: false, result, clothing };
  });

  function updateButtons(): void {
    home.disabled = busy;
    for (const offer of offers) offer.swap.disabled = busy || !offer.ready;
  }

  async function refresh(message: string): Promise<void> {
    try {
      const [{ materials }, { wardrobe, seen }] = await Promise.all([api.getInventory(), api.getPlayer()]);
      if (closed) return;
      for (const offer of offers) {
        const step = offer.result === 'beacon_bottle' ? stormBottleProgress(seen) : null;
        const owned = step === 'done' || (offer.clothing && (wardrobe[offer.result] ?? 0) > 0);
        const locked = step === 'shore' || step === 'lighthouse';
        offer.swap.textContent = owned ? 'Owned' : locked ? 'Locked' : 'Swap';
        offer.ready = !owned && !locked;
        if (step === 'nella' && list.firstChild !== offer.row) list.prepend(offer.row);
        if (locked && !offer.row.querySelector('.beach-caption')) {
          const hint = step === 'shore' ? 'Read the storm bottle on the pier.' : 'Light the striped tower on the shore.';
          offer.row.append(el('div', 'beach-caption', hint));
        }
        for (const { id, need, amount } of offer.prices) {
          const have = materials[id] ?? 0;
          amount.textContent = `${have}/${need}`;
          amount.classList.toggle('short', have < need);
          if (have < need) offer.ready = false;
        }
      }
      status.textContent = message;
    } catch {
      for (const offer of offers) offer.ready = false;
      status.textContent = 'Could not check your bag. Reopen the counter.';
    }
    updateButtons();
  }

  async function trade(result: string, name: string): Promise<void> {
    if (closed || busy) return;
    busy = true;
    updateButtons();
    status.textContent = 'Swapping…';
    const gains = await api.craft('beach:swap:' + result).catch(() => null);
    if (gains?.length) changed();
    if (closed) return;
    await refresh(gains?.length ? name + ' added to your bag.' : 'No swap. Check your bag space and supplies.');
    if (closed) return;
    if (gains?.length && tavern) home.hidden = false;
    // A local craft can finish between two taps of the same double tap.
    unlock = setTimeout(() => {
      busy = false;
      updateButtons();
    }, 450);
  }

  dialog.addEventListener('cancel', e => { e.preventDefault(); userClose(); });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) userClose();
  });
  parent.append(dialog);
  dialog.showModal();
  void refresh('Trade finds for a sailor cap or a decoration.');
  return cleanup;
}
