// RT2 TODAY'S CRYPT: the run choice under the crypt door question (confirmBuy `extra`): "Today's crypt" (the day's twist, its line, the
// shard reward or "yours already", the shard ladder, the hours to the next twist) or "A random run". Words come from shared
// dungeon/dailyRun.ts dailyCryptLines; the start goes through GameAPI dungeonStart(lunch, { daily }). Used by crypt3d askEnter and by
// askCryptRun for any other crypt door (the land's shaft house can call it the same way).
import { DUNGEON_KEY_COST, bonusesOf, dailyCryptLines, lunchBoxMaxOf, type DailyCryptView, type DungeonRun, type FoodId, type GameAPI } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, textButton } from '../../ui/dom.ts';
import { createLunchPicker } from '../../ui/lunchPicker.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { elderEntryLine } from './entryLines.ts';
import { tripEntryLine } from '../core/tripCard3d.ts';
import './dailyCrypt3d.css';

export interface RunChoice {
  readonly el: HTMLElement;
  /** True = today's crypt is picked. */
  daily(): boolean;
}

/** The two-way choice; null while the daily crypt is switched off (the door asks as before). */
export function createRunChoice(v: DailyCryptView): RunChoice | null {
  if (!v.enabled) return null;
  const w = dailyCryptLines(v);
  const box = el('div', 'daily-crypt');
  let daily = !v.claimed; // today's crypt first while its shard is still to earn
  const card = el('div', 'daily-crypt-card');
  card.append(el('div', 'daily-crypt-title', w.title), el('div', 'daily-crypt-line', w.twist), el('div', 'daily-crypt-reward', w.reward), el('div', 'daily-crypt-small', `${w.ladder} ${w.next}`));
  const row = el('div', 'daily-crypt-row');
  const today = textButton("Today's crypt", () => set(true), 'daily-crypt-btn');
  const random = textButton('A random run', () => set(false), 'daily-crypt-btn');
  today.dataset.run = 'daily';
  random.dataset.run = 'random';
  function set(d: boolean): void {
    daily = d;
    for (const [b, on] of [[today, d], [random, !d]] as const) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    card.classList.toggle('off', !d);
  }
  set(daily);
  row.append(today, random);
  box.append(card, row);
  return { el: box, daily: () => daily };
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
  const choice = createRunChoice(await api.getDailyCrypt());
  const extra = el('div', 'daily-crypt-extra');
  if (choice) extra.append(choice.el);
  extra.append(lunch.el);
  if (!(await confirmBuy(ui, { name: 'The crypt', detail, price: free ? null : DUNGEON_KEY_COST, yes: 'Enter', extra }))) return null;
  await before?.();
  const run = await api.dungeonStart(lunch.chosen() as FoodId[], { daily: choice?.daily() ?? false });
  return { run };
}
