// THE STOP POINT on the two cards at the mine's ladder and the crypt's stairs (rules and words: shared/src/dungeon/stopPoint.ts): your hp,
// then the same three lines everywhere: what you carry, what a fall costs, what is new one floor down.
import type { StopPoint } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import './stopLines.css';

export function hpBar(hp: number, maxHp: number, heal = 0): HTMLElement {
  const bar = el('div', 'stop-hp');
  const fill = el('div', 'stop-hp-fill');
  const share = Math.max(0, Math.min(1, hp / maxHp));
  fill.style.width = `${share * 100}%`;
  bar.classList.toggle('low', share <= 0.35);
  bar.append(fill, el('span', '', `${Math.max(0, hp)} / ${maxHp} hp${heal > 0 ? `, +${heal} on the way down` : ''}`));
  return bar;
}

/** `carry` false = the card already shows the bag as pictures. */
export function stopLines(s: StopPoint, place: 'mine' | 'crypt', carry = true): HTMLElement {
  const box = el('dl', 'stop-lines');
  const line = (kind: string, label: string, text: string): void => {
    box.append(el('dt', '', label), el('dd', kind, text));
  };
  if (carry) line('carry', 'You carry', s.carry);
  if (s.risk) line(s.risk.calm ? 'calm' : 'risk', 'If you fall', s.risk.text);
  if (s.deeper) line('news', `${place === 'mine' ? 'Depth' : 'Floor'} ${s.deeper.floor}`, s.deeper.text);
  return box;
}
