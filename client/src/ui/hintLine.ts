// ONE SHARED POINTER LINE (LOOK 21 DEC, item 6): the catch card 'Almost: ...', the crypt stairs card 'If you fall: ...', the mine
// climb-out card 'Copper bar: for ...' and the stall's wares line all say the same thing, 'what does this lead to', so they look the same:
// a small pictogram of the thing, the keyword in gold, the rest in cream; a warning has a coral stripe, a chance a gold one.
// Text only comes in; no rule here. At most two lines per card (hintLines).
import { el } from './dom.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import './hintLine.css';

export type HintKind = 'warn' | 'chance';

/** A plain note that is a pointer line (not the goal or worth lines): the fall warning, the bar's use, the almost-a-dish. */
export function isHintNote(text: string): boolean {
  return /^(If you fall|Run chest|Almost|Copper bar|Iron bar|Mithril bar|Steel bar|[A-Z][a-z ]+ bar)\b/.test(text);
}

/** The keyword is everything before the first colon (when it is short), else nothing. */
export function splitHint(text: string): { key: string; rest: string } {
  const at = text.indexOf(':');
  if (at <= 0 || at > 28) return { key: '', rest: text };
  return { key: text.slice(0, at), rest: text.slice(at + 1).trim() };
}

export function hintIcon(text: string): IconName {
  if (text.startsWith('If you fall')) return 'dungeon';
  // SURPRISE LADDER V4: the chest in the (lowest) tier the line names.
  if (text.startsWith('Run chest')) return `surprise_chest_${/Bronze|Silver|Gold|Diamond/.exec(text)?.[0].toLowerCase() ?? 'bronze'}` as IconName;
  if (text.startsWith('Almost')) return 'fish';
  if (/ bar\b/.test(text.slice(0, 20))) return 'pickaxe';
  return 'bag';
}

export function hintLine(text: string, kind: HintKind = text.startsWith('If you fall') ? 'warn' : 'chance', icon: IconName = hintIcon(text)): HTMLElement {
  const row = el('div', `hint-line hint-${kind}`);
  const pic = el('span', 'hint-icon');
  pic.append(pixelIcon(icon));
  const { key, rest } = splitHint(text);
  const words = el('span', 'hint-words');
  if (key) words.append(el('b', 'hint-key', key), ' ' + rest);
  else words.append(rest);
  row.append(pic, words);
  return row;
}

/** Appends a card's notes: pointer lines in the shared form (at most two), the rest as before. */
export function appendNotes(box: HTMLElement, notes: readonly string[], plain: (text: string) => HTMLElement): void {
  let hints = 0;
  for (const n of notes) {
    if (!isHintNote(n)) box.append(plain(n));
    else if (hints++ < 2) box.append(hintLine(n));
  }
}
