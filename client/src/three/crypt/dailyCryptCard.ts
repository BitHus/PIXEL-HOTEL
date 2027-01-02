// THE CRYPT DOOR (owner 24 Dec: no second yes). One open run and no food to take = straight in, no card. Else only the choice: one button
// per run (the crypt / today's crypt / the harder crypt, whose tier I to V is picked on a strip above its button) with one short line and its price, a tap on it goes in; "Pack food" waits under it
// when you carry food. The start goes through GameAPI dungeonStart(lunch, { daily }). Used by crypt3d askEnter.
import { cryptKey, DUNGEON_KEY_COST, FOOD_TYPES, bonusesOf, cryptPrizeLine, CRYPT_TIERS, cryptTierCleared, cryptTierOpen, getCryptTier, lunchBoxMaxOf, nextCryptPrize, type CryptPrize, type DungeonRun, type FoodId, type GameAPI, type SeenMap, topCryptTier } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, textButton } from '../../ui/dom.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { createLunchPicker } from '../../ui/lunchPicker.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { dailyRowLine, defaultRun, keyPrice, tierPrizeLine, type RunKind } from './entryLines.ts';
import './dailyCrypt3d.css';

interface RunRow {
  kind: RunKind;
  name: string;
  line: string;
  /** A picture of the extra prize (today's shard while it is still to earn). */
  prize?: string;
}

/** What you play for: the next wearable, its picture and what it still asks. Words only, no button. */
function prizeRow(next: CryptPrize): HTMLElement {
  const row = el('div', 'crypt-next');
  const img = el('img', 'crypt-next-pic');
  img.src = clothingIconUrl(next.id);
  img.alt = '';
  img.draggable = false;
  const words = el('span', 'crypt-run-words');
  words.append(el('span', 'crypt-run-name', `Next prize: ${next.name}`), el('span', 'crypt-run-line', cryptPrizeLine(next)));
  row.append(img, words);
  return row;
}

/** One button per run; a tap goes in. */
function runRows(rows: readonly RunRow[], price: string, go: (kind: RunKind) => void): HTMLElement {
  const box = el('div', 'crypt-runs');
  for (const r of rows) {
    const b = el('button', 'btn crypt-run');
    b.type = 'button';
    b.dataset.run = r.kind;
    const words = el('span', 'crypt-run-words');
    words.append(el('span', 'crypt-run-name', r.name), el('span', 'crypt-run-line', r.line));
    b.append(words);
    if (r.prize) {
      const img = el('img', 'crypt-run-prize');
      img.src = r.prize;
      img.alt = '';
      img.draggable = false;
      b.append(img);
    }
    b.append(el('span', 'crypt-run-price', price));
    b.addEventListener('click', () => go(r.kind));
    box.append(b);
  }
  return box;
}

/** CRYPT TIERS: a strip I to V that only picks, and one button that goes in. A closed tier can be looked at: its rule, its prize, what comes
 *  first. */
function tierBlock(seen: SeenMap, price: string, go: (tier: number) => void): HTMLElement {
  const box = el('div', 'crypt-tiers');
  const strip = el('div', 'crypt-tier-strip');
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Tier');
  const b = el('button', 'btn crypt-run');
  b.type = 'button';
  b.dataset.run = 'tier';
  const name = el('span', 'crypt-run-name');
  const rule = el('span', 'crypt-run-line');
  const win = el('span', 'crypt-run-line crypt-tier-win');
  const top = el('span', 'crypt-tier-top');
  const cost = el('span', 'crypt-run-price', price);
  top.append(name, cost);
  const words = el('span', 'crypt-run-words');
  words.append(rule, win);
  const img = el('img', 'crypt-run-prize crypt-tier-prize');
  img.alt = '';
  img.draggable = false;
  b.append(top, words, img);
  let at = topCryptTier(seen);
  const show = (n: number): void => {
    const t = getCryptTier(n)!;
    at = n;
    for (const x of strip.children) x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.tier === String(n)));
    const open = cryptTierOpen(seen, n);
    name.textContent = `Harder crypt ${t.mark}`;
    rule.textContent = t.rule;
    win.textContent = tierPrizeLine(t, seen);
    img.src = t.prize.kind === 'clothing' ? clothingIconUrl(t.prize.id) : furnitureIconUrl(t.prize.id);
    b.disabled = !open;
    cost.hidden = !open;
  };
  for (const t of CRYPT_TIERS) {
    const s = el('button', 'btn crypt-tier', t.mark);
    s.type = 'button';
    s.dataset.tier = String(t.n);
    const state = cryptTierCleared(seen, t.n) ? 'cleared' : cryptTierOpen(seen, t.n) ? 'open' : 'closed';
    s.classList.add(state);
    s.setAttribute('aria-label', `Tier ${t.mark}, ${state}`);
    s.addEventListener('click', () => show(t.n));
    strip.append(s);
  }
  show(at);
  b.addEventListener('click', () => go(at));
  box.append(strip, b);
  return box;
}

/**
 * The crypt door: null = closed without choosing; else the started run (or null from the API, reported by the caller). `say` names the
 * key's price when no card showed it. `before` runs before the start (the land leaves the realm there); false = do not start.
 */
export async function askCryptRun(api: GameAPI, ui: HTMLElement, say: (line: string) => void, before?: () => Promise<unknown>): Promise<{ run: DungeonRun | null } | null> {
  const p = await api.getPlayer();
  if (cryptKey({ player: p, run: null }) === 'open_first') {
    say(`Open the chests in your bag first. The crypt key costs ${DUNGEON_KEY_COST} ${moneyWords()}.`);
    return null;
  }
  const view = await api.getDailyCrypt();
  const free = p.wallet.gems < DUNGEON_KEY_COST;

  const rows: RunRow[] = [{ kind: 'random', name: 'The crypt', line: 'New rooms every time' }];
  if (view.enabled) rows.push({ kind: 'daily', name: "Today's crypt", line: dailyRowLine(view), ...(view.claimed ? {} : { prize: materialIconUrl('crypt_shard') }) });
  const tiers = topCryptTier(p.seen) > 0;
  const hasFood = FOOD_TYPES.some((f) => (p.materials[f.id] ?? 0) > 0);

  let kind: RunKind = 'random';
  let tier = 0;
  let food: FoodId[] = [];
  const card = rows.length > 1 || tiers || hasFood;
  if (card) {
    let yes = (): void => {};
    const lunch = createLunchPicker(p.materials, lunchBoxMaxOf(bonusesOf(p)));
    const choice = runRows(rows, keyPrice(free), (k) => {
      kind = k;
      yes();
    });
    const extra = el('div', 'crypt-entry-body');
    const next = nextCryptPrize(p);
    if (next) extra.append(prizeRow(next));
    extra.append(choice);
    if (tiers)
      extra.append(
        tierBlock(p.seen, keyPrice(free), (n) => {
          kind = 'tier';
          tier = n;
          yes();
        }),
      );
    if (hasFood) {
      lunch.el.hidden = true;
      const pack = textButton('Pack food', () => {
        lunch.el.hidden = !lunch.el.hidden;
        pack.setAttribute('aria-expanded', String(!lunch.el.hidden));
        if (!lunch.el.hidden) lunch.el.scrollIntoView({ block: 'nearest' }); // a low screen: the card's middle scrolls
      }, 'crypt-more-btn');
      pack.setAttribute('aria-expanded', 'false');
      lunch.el.classList.add('crypt-more-body');
      extra.append(pack, lunch.el);
    }
    const picked = confirmBuy(ui, { title: 'The crypt', name: '', detail: '', price: null, noPrice: true, cls: 'crypt-entry', extra, pick: (go) => (yes = go) });
    // Keyboard: Enter takes today's crypt for a regular, else the plain one.
    choice.querySelector<HTMLButtonElement>(`[data-run="${defaultRun(view, p.seen)}"]`)?.focus({ preventScroll: true });
    if (!(await picked)) return null;
    food = lunch.chosen() as FoodId[];
  }
  const picked = kind as RunKind;
  const dayChanged = async () => {
    if ((await api.getDailyCrypt()).day === view.day) return false;
    say("A new day has started. Open the door again to see today's crypt.");
    return true;
  };
  if (picked === 'daily' && await dayChanged()) return null;
  if (before) {
    if ((await before()) === false) return null;
    if (picked === 'daily' && await dayChanged()) return null;
  }
  const run = await api.dungeonStart(food, { daily: picked === 'daily', ...(picked === 'tier' ? { tier } : {}) });
  if (run && !card && !free) say(`Crypt key: ${DUNGEON_KEY_COST} ${moneyWords()}.`);
  return { run };
}
