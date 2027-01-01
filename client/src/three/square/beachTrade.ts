import { BEACH_OFFERS, BEACH_PIER_KIT, getClothing, getFurnitureType, getMaterialType, stormBottleProgress, weeklyBeachOffer, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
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
    dialog.querySelector<HTMLButtonElement>('.confirm-panel .panel-close')?.click();
    dialog.close();
    dialog.remove();
  }

  function userClose(): void {
    if (closed) return;
    cleanup();
    close();
  }

  type Weekly = NonNullable<ReturnType<typeof weeklyBeachOffer>>;
  function makeOffer({ result, cost, kind }: (typeof BEACH_OFFERS)[number] | typeof BEACH_PIER_KIT, weekly?: Weekly) {
    const clothing = kind === 'clothing';
    const kit = kind === 'blocks';
    const name = kit ? 'Pier kit' : clothing ? getClothing(result)!.name : getFurnitureType(result).name;
    const row = el('section', 'beach-offer');
    const prize = el('div', 'beach-prize');
    if (kit) prize.append(icon(materialIconUrl('dock_planks')));
    else prize.append(icon(clothing ? clothingIconUrl(result) : furnitureIconUrl(result)));
    const action = weekly?.action ?? 'beach:swap:' + result;
    const swap = textButton('Swap', () => void trade(action, name, prices, weekly?.resetAt), 'beach-swap');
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
    row.append(prize, el('h3', '', name), swap);
    if (kit) {
      const blocks = el('div', 'beach-costs');
      for (const [id, qty] of Object.entries(BEACH_PIER_KIT.blocks) as [MaterialId, number][]) {
        const part = el('div', 'beach-cost');
        part.append(icon(materialIconUrl(id)), el('span', '', getMaterialType(id).name), el('strong', '', '+' + qty));
        blocks.append(part);
      }
      row.append(blocks, el('div', 'beach-caption', 'Build on Your Land. Trade these finds'));
    }
    row.append(costs);
    if (weekly) {
      row.classList.add('beach-weekly');
      const reset = new Date(weekly.resetAt).toUTCString().slice(5, 11);
      row.prepend(el('div', 'beach-caption', 'Weekly · Renews ' + reset + ' at 00:00 UTC'));
    }
    return { row, swap, prices, ready: false, result, clothing, name, action, weekly: !!weekly };
  }
  const offers = BEACH_OFFERS.map(o => makeOffer(o));
  offers.splice(1, 0, makeOffer(BEACH_PIER_KIT));
  list.append(...offers.map(o => o.row));

  function updateButtons(): void {
    home.disabled = busy;
    for (const offer of offers) offer.swap.disabled = busy || !offer.ready;
  }

  async function refresh(message: string): Promise<void> {
    try {
      const [{ materials }, { wardrobe, seen }] = await Promise.all([api.getInventory(), api.getPlayer()]);
      if (closed) return;
      const weekly = weeklyBeachOffer(seen, Date.now());
      // The weekly row is always first when present. Keep the existing buttons stable during swaps.
      if (offers[0]?.weekly && offers[0].action !== weekly?.action) offers.shift()?.row.remove();
      if (weekly && !offers[0]?.weekly) {
        const offer = makeOffer({ kind: 'furniture', result: weekly.result, cost: weekly.cost }, weekly);
        offers.unshift(offer);
        list.prepend(offer.row);
      }
      for (const offer of offers) {
        const step = offer.result === 'beacon_bottle' ? stormBottleProgress(seen) : null;
        const owned = step === 'done' || (offer.clothing && (wardrobe[offer.result] ?? 0) > 0);
        const locked = step === 'shore' || step === 'lighthouse';
        const claimed = offer.weekly && weekly?.claimed;
        offer.swap.textContent = claimed ? 'Claimed' : owned ? 'Owned' : locked ? 'Locked' : 'Swap';
        if (offer.weekly) offer.swap.setAttribute('aria-label', (claimed ? 'Claimed ' : 'Swap for ') + offer.name);
        offer.ready = !claimed && !owned && !locked;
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

  async function trade(action: string, name: string, prices: { id: MaterialId; need: number }[], resetAt?: number): Promise<void> {
    if (closed || busy) return;
    busy = true;
    updateButtons();
    const yes = await confirmBuy(dialog, {
      title: 'Confirm swap', name, yes: 'Swap', price: null, noPrice: true,
      detail: 'You give ' + prices.map(({ id, need }) => need + ' × ' + getMaterialType(id).name).join(', '),
    });
    if (closed) return;
    if (!yes) {
      busy = false;
      updateButtons();
      return;
    }
    status.textContent = 'Swapping…';
    const gains = await api.craft(action).catch(() => null);
    if (gains?.length) changed();
    if (closed) return;
    const expired = resetAt !== undefined && Date.now() >= resetAt;
    const success = action === 'beach:swap:' + BEACH_PIER_KIT.result
      ? 'Pier kit in your bag. Build on Your Land.'
      : name + ' added to your bag.';
    await refresh(gains?.length ? success
      : expired ? 'New week. Check Nella’s new offer.' : 'No swap. Check your bag space and supplies.');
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
  void refresh('Trade finds for a pier kit, sailor cap or decoration.');
  return cleanup;
}
