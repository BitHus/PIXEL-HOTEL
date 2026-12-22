// BIG-CRYPT-1 THE RUNE GATE'S GIFT card (rules: shared/src/dungeon/gateChoice.ts; this file only asks): while the open gate's choice
// is open (every key taken, near the stairs, no gift yet) a two-card picker shows Ward / Mend; a tap sends the GameAPI input 'gate'.
// It reuses the landmark gift / shrine card's stone panel (cryptLife3d.css, shrine3d.css): no new CSS. The artist may restyle.
import { gateChoiceOpen, GATE_CARDS, GATE_PICKS, type DungeonRun, type GatePick } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import './cryptLife3d.css';
import './shrine3d.css';

const PICTURE: Record<GatePick, IconName> = { ward: 'armor', mend: 'heart' };

export class GateCard3d {
  private readonly card: HTMLElement;
  private on = false;

  constructor(ui: HTMLElement, pick: (p: GatePick) => void) {
    this.card = el('div', 'ui-panel crypt3d-gift crypt3d-shrine');
    const row = el('div', 'crypt3d-gift-row');
    row.append(
      ...GATE_PICKS.map((id) => {
        const c = GATE_CARDS[id];
        const btn = textButton('', () => pick(id), 'crypt3d-gift-btn');
        const sign = el('span', 'crypt3d-gift-sign');
        sign.append(pixelIcon(PICTURE[id]));
        btn.append(sign, el('span', 'crypt3d-gift-label', c.name), el('span', 'crypt3d-gift-note', c.note));
        btn.setAttribute('aria-label', `${c.name}: ${c.note}`);
        return btn;
      }),
    );
    this.card.append(el('div', 'crypt3d-gift-title', 'The rune gate opens'), el('div', 'crypt3d-gift-line', 'Take one gift for this run.'), row);
    this.card.hidden = true;
    ui.append(this.card);
  }

  /** Every frame: shown exactly while the gate's choice is open. */
  update(r: DungeonRun, calm = true): void {
    const open = calm && gateChoiceOpen(r); // C3: no card over a fight
    if (open === this.on) return;
    this.on = open;
    this.card.hidden = !open;
  }

  clear(): void {
    this.on = false;
    this.card.hidden = true;
  }
}
