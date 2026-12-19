// RT2 TODAY'S CRYPT: the run choice under the crypt door question (confirmBuy `extra`): "Today's crypt" (the day's twist, its line, the
// shard reward or "yours already", the shard ladder, the hours to the next twist) or "A random run". Words come from shared
// dungeon/dailyRun.ts dailyCryptLines; the start goes through GameAPI dungeonStart(lunch, { daily }). Used by crypt3d askEnter and by
// askCryptRun for any other crypt door (the land's shaft house can call it the same way).
import { DUNGEON_KEY_COST, bonusesOf, dailyCryptLines, elderTierOpen, lunchBoxMaxOf, type DailyCryptView, type DungeonRun, type FoodId, type GameAPI } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, textButton } from '../../ui/dom.ts';
import { createLunchPicker } from '../../ui/lunchPicker.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { ELDER_TIER_TITLE, elderEntryLine, elderTierLine } from './entryLines.ts';
import { tripEntryLine } from '../core/tripCard3d.ts';
import './dailyCrypt3d.css';

export interface RunChoice {
  readonly el: HTMLElement;
  /** True = today's crypt is picked. */
  daily(): boolean;
  /** Picks today's crypt (true) or a random run (false); null = a random run chosen elsewhere (the Elder crypt): neither button is outlined. */
  set(daily: boolean | null): void;
}

/** The two-way choice; null while the daily crypt is switched off (the door asks as before). */
export function createRunChoice(v: DailyCryptView, onPick?: (daily: boolean) => void): RunChoice | null {
  if (!v.enabled) return null;
  const w = dailyCryptLines(v);
  const box = el('div', 'daily-crypt');
  let daily = !v.claimed; // today's crypt first while its shard is still to earn
  const card = el('div', 'daily-crypt-card');
  card.append(el('div', 'daily-crypt-title', w.title), el('div', 'daily-crypt-line', w.twist), el('div', 'daily-crypt-reward', w.reward), el('div', 'daily-crypt-small', `${w.ladder} ${w.next}`));
  const row = el('div', 'daily-crypt-row');
  const today = textButton("Today's crypt", () => { set(true); onPick?.(true); }, 'daily-crypt-btn');
  const random = textButton('A random run', () => { set(false); onPick?.(false); }, 'daily-crypt-btn');
  today.dataset.run = 'daily';
  random.dataset.run = 'random';
  function set(d: boolean | null): void {
    daily = d === true;
    // TESTER 19 DEC: only the chosen run is outlined; with the Elder crypt picked, 'A random run' is not lit as well.
    for (const [b, on] of [[today, d === true], [random, d === false]] as const) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    card.classList.toggle('off', d !== true);
  }
  set(daily);
  row.append(today, random);
  box.append(card, row);
  return { el: box, daily: () => daily, set };
}

/** THE ELDER CRYPT (19 Dec C): one on / off card under the door question, only once the tier is open. Picking it means a random run
 *  (never today's crypt); `onChange` tells the caller. */
export function createElderTierToggle(onChange: (on: boolean) => void): { readonly el: HTMLElement; on(): boolean; set(on: boolean): void } {
  let on = false;
  const btn = textButton(ELDER_TIER_TITLE, () => { set(!on); onChange(on); }, 'daily-crypt-btn elder-tier-btn');
  btn.dataset.run = 'elders';
  const box = el('div', 'daily-crypt elder-tier');
  const card = el('div', 'daily-crypt-card elder-tier-card');
  card.append(el('div', 'daily-crypt-small', elderTierLine()));
  const row = el('div', 'daily-crypt-row');
  row.append(btn);
  box.append(card, row);
  function set(v: boolean): void {
    on = v;
    btn.classList.toggle('on', v);
    btn.setAttribute('aria-pressed', String(v));
    card.classList.toggle('off', !v);
  }
  set(false);
  return { el: box, on: () => on, set };
}

/**
 * The whole crypt door question with the run choice and the lunch box: null = the player said no; else the started run (or null from
 * the API, reported by the caller). `before` runs after the yes and before the start (the land leaves the realm there).
 */
export async function askCryptRun(api: GameAPI, ui: HTMLElement, before?: () => Promise<void>): Promise<{ run: DungeonRun | null } | null> {
  const p = await api.getPlayer();
  const free = p.wallet.gems < DUNGEON_KEY_COST;
  const aim = tripEntryLine(p, 'crypt');
  const elder = elderEntryLine();
  const detail =
    (free ? `A free run, because you have less than 10 ${moneyWords()}. Fight, open chests, bring the loot home.` : `The key costs 10 ${moneyWords()}. Fight, open chests, bring the loot home.`) +
    (elder ? ` ${elder}` : '') +
    (aim ? ` ${aim}` : '');
  const lunch = createLunchPicker(p.materials, lunchBoxMaxOf(bonusesOf(p)));
  // THE ELDER CRYPT: picking it picks a random run; picking today's crypt turns it off.
  let tier: ReturnType<typeof createElderTierToggle> | null = null;
  const choice = createRunChoice(await api.getDailyCrypt(), () => tier?.set(false));
  if (elderTierOpen(p.seen)) tier = createElderTierToggle((on) => choice?.set(on ? null : false));
  const extra = el('div', 'daily-crypt-extra');
  if (choice) extra.append(choice.el);
  if (tier) extra.append(tier.el);
  extra.append(lunch.el);
  // Tester 19 Dec D: the hang-tag price peeked out cut under the scrolled text box; the key's price is in the text and on 'Enter for 10'.
  if (!(await confirmBuy(ui, { name: 'The crypt', detail, price: free ? null : DUNGEON_KEY_COST, noPrice: true, yes: 'Enter', extra }))) return null;
  await before?.();
  const elderTier = tier?.on() ?? false;
  const run = await api.dungeonStart(lunch.chosen() as FoodId[], { daily: !elderTier && (choice?.daily() ?? false), ...(elderTier ? { elderTier } : {}) });
  return { run };
}
