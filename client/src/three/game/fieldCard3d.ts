// FV6 FIELD CARD (docs/PLAN-FARM-REVIVAL-4DEC.md FV6): press-and-hold a plant (or punch one that is not ripe) and a small Lantern Dark
// card pops above it: the name (rank colour), the stage, the time left in words, and up to three plain lines from the real rules
// (shared/src/fieldCard.ts: splice partner + clue ladder, companion row, watered only while watering is on, an errand ask, what the
// crop is for in the tavern). It replaces the "Not ripe
// yet: N min" toast. Extra lines get reading time, the time line ticks each second, and any press
// elsewhere closes it. Never a button, never over a panel (fieldCard3d.css). No rules here.
import { recipeViewer } from '../../api/recipeViewer.ts';
import { fieldCard, fieldCardMs, type FieldErrand, type GameAPI, type Plant } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import './fieldCard3d.css';

export interface FieldCardShow {
  plant: Plant;
  /** The API clock now (ms): plants count in it. */
  now(): number;
  /** Where the plant's top is on screen (re-read each second; null = off screen: the card stays where it was). */
  at(): { x: number; y: number } | null;
}

export function createFieldCard3d(ui: HTMLElement, api: GameAPI) {
  const card = el('div', 'ui-hud field-card');
  card.hidden = true;
  card.setAttribute('role', 'status');
  const head = el('div', 'field-card-head');
  const name = el('span', 'field-card-name');
  const stage = el('span', 'field-card-stage');
  head.append(name, stage);
  const time = el('div', 'field-card-time');
  const lines = el('div', 'field-card-lines');
  card.append(head, time, lines);
  ui.append(card);

  let found: readonly string[] = [];
  let watering = false;
  let craved: readonly string[] = [];
  let errand: FieldErrand | null = null;
  let shown: FieldCardShow | null = null;
  let until = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  /** The player's found splice pairs and whether watering is on (read once per show; the card draws at once with what it has). */
  const learn = async (): Promise<void> => {
    try {
      const [p, can] = await Promise.all([api.getPlayer(), api.getWateringCan()]);
      found = p.splicesFound ?? [];
      watering = can.on;
    } catch {
      /* keep the last known */
    }
    // FARM 19 DEC C: this week's cravings and today's errand, for the 'what it is for' and errand ask lines (shared fieldCard.ts).
    try {
      const [t, e] = await Promise.all([api.getTavern(), api.getErrand()]);
      craved = t.craved ?? [];
      errand = e;
    } catch {
      /* keep the last known */
    }
  };

  const place = (p: { x: number; y: number }): void => {
    const w = card.offsetWidth || 220;
    const h = card.offsetHeight || 90;
    const x = Math.min(Math.max(8, p.x - w / 2), innerWidth - w - 8);
    // A wrapped title can push the card behind the guide. Move below a high plant instead.
    const guide = ui.querySelector('.g2:not([hidden])')?.getBoundingClientRect();
    const top = Math.max(64, (guide?.bottom ?? 0) + 8);
    const bar = ui.querySelector('.hotbar')?.getBoundingClientRect();
    const bottom = (bar?.height ? bar.top : innerHeight) - 8;
    const above = p.y - h - 14;
    const y = Math.min(Math.max(top, above >= top ? above : p.y + 14), bottom - h);
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
  };

  const draw = (allowReading = false): void => {
    if (!shown) return;
    const c = fieldCard({ plant: shown.plant, now: shown.now(), found, watering, craved, errand, who: recipeViewer() ?? {} });
    name.textContent = c.title;
    name.style.color = `var(--rank-${c.rank}, var(--ui-accent, #feae34))`;
    stage.textContent = c.stageText;
    stage.className = `field-card-stage stage-${c.stage}`;
    time.textContent = c.timeText;
    time.classList.toggle('ripe', c.ripe);
    lines.replaceChildren(...c.lines.map((l) => el('div', 'field-card-line', l)));
    const p = shown.at();
    if (p) place(p);
    if (allowReading) until = Math.max(until, performance.now() + fieldCardMs(c));
  };

  const hide = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
    shown = null;
    card.hidden = true;
  };

  // Any press that is not the plant's own hold closes it (the hold that opened it already went down).
  window.addEventListener('pointerdown', (e) => {
    if (shown && !card.contains(e.target as Node)) hide();
  }, true);

  return {
    /** Show the card for this plant (a new show replaces the old one). */
    show(s: FieldCardShow): void {
      shown = s;
      card.hidden = false;
      until = 0;
      draw(true);
      if (timer === null)
        timer = setInterval(() => {
          if (!shown || performance.now() > until) return hide();
          draw();
        }, 1000);
      void learn().then(() => {
        if (shown === s) draw(true);
      });
    },
    hide,
    get shown(): boolean {
      return shown !== null;
    },
  };
}

export type FieldCard3d = ReturnType<typeof createFieldCard3d>;

const cards = new WeakMap<HTMLElement, FieldCard3d>();
/** ONE card per UI root (the rooms' block play and the realm share it). */
export function fieldCard3dFor(ui: HTMLElement, api: GameAPI): FieldCard3d {
  let c = cards.get(ui);
  if (!c) cards.set(ui, (c = createFieldCard3d(ui, api)));
  return c;
}
