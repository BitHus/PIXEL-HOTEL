// LEVEL GIFTS: the level card (a tap on your level). One thing at a time on top: what waits (Take all), then each choice of 1 of 3, else the
// next gift. Under it the next milestone, then the coming levels (all of them on request). Only draws; the rows come from GameAPI.
import { getClothing, type LevelCard, type LevelGiftRow } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { gainIconUrl } from './itemIcon.ts';
import { giftExtras, giftText, giftThings, thingText, type GiftThing } from './levelText.ts';
import { panelShell } from './panelShell.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import './levelPanel.css';

/** Pictures in the gift box before "and N more"; levels in the short list. */
const THINGS_MAX = 12;
const ROWS_SHORT = 5;

export interface LevelPanel {
  el: HTMLElement;
  refresh(card: LevelCard): void;
  /** The panel opened: choices put off with Later come back. */
  opened(): void;
}

export function createLevelPanel(parent: HTMLElement, takeAll: () => Promise<string | null>, pick: (level: number, id: string) => Promise<string | null>): LevelPanel {
  const shell = panelShell(parent, 'level-panel', 'Your level');
  let card: LevelCard | null = null;
  let later = false;
  let all = false;
  let chosen: string | null = null;
  let busy = false;
  /** What just went into the bag: one line on the gift box, until the next tap. */
  let said: string | null = null;

  // (The toast lane has no room beside a full phone panel, so the card says it itself.)
  const run = async (job: () => Promise<string | null>): Promise<void> => {
    if (busy) return;
    busy = true;
    draw();
    try {
      said = await job();
    } finally {
      busy = false;
      chosen = null;
      draw();
    }
  };
  const pic = (id: string): HTMLImageElement => {
    const i = el('img');
    i.src = gainIconUrl(id);
    i.alt = '';
    i.draggable = false;
    return i;
  };
  const face = (r: LevelGiftRow): HTMLElement => {
    const box = el('div', 'lvl-face');
    const things = giftThings([r]);
    if (r.chosen) box.append(pic(r.chosen));
    else if (r.icon && getClothing(r.icon)) box.append(pic(r.icon));
    else if (things.length === 0) box.append(pixelIcon((r.icon as IconName | undefined) ?? 'star'));
    else box.append(pic(things[0]!.id));
    return box;
  };
  const tile = (t: GiftThing): HTMLElement => {
    const d = el('div', 'lvl-thing');
    d.title = thingText(t);
    d.setAttribute('role', 'img');
    d.setAttribute('aria-label', thingText(t));
    d.append(pic(t.id));
    if (t.n > 1) d.append(el('span', 'lvl-n', `×${t.n}`));
    return d;
  };
  const line = (r: LevelGiftRow): HTMLElement => {
    const d = el('div', `lvl-row ui-card ${r.state}${r.milestone ? ' big' : ''}`);
    const words = el('div', 'lvl-words');
    words.append(el('div', 'lvl-at', `Level ${r.level}`), el('div', 'lvl-gives', giftText(r)));
    const extra = giftExtras(r);
    if (extra) words.append(el('div', 'lvl-extra', extra));
    if (r.later) words.append(el('div', 'lvl-soon', 'Coming later'));
    d.append(face(r), words);
    if (r.state === 'taken') d.append(el('span', 'lvl-stamp', 'Taken'));
    return d;
  };

  const giftBox = (c: LevelCard): HTMLElement => {
    const box = el('section', 'lvl-box ui-card');
    if (said) box.append(el('div', 'lvl-said', said));
    if (c.ready.length > 0) {
      const things = giftThings(c.ready);
      box.append(el('h3', '', c.ready.length === 1 ? `Your gift for level ${c.ready[0]!.level}` : `${c.ready.length} gifts are waiting`));
      const grid = el('div', 'lvl-things');
      grid.append(...things.slice(0, THINGS_MAX).map(tile));
      if (things.length > 0) box.append(grid);
      if (things.length === 1) box.append(el('div', 'lvl-gives', thingText(things[0]!)));
      if (things.length > THINGS_MAX) box.append(el('div', 'lvl-extra', `and ${things.length - THINGS_MAX} more`));
      for (const r of c.ready.filter((x) => x.opens)) box.append(line(r));
      const b = textButton(c.ready.length === 1 ? 'Take' : 'Take all', () => void run(takeAll), 'primary lvl-take');
      b.disabled = busy;
      box.append(b);
      return box;
    }
    const p = c.picks[0];
    if (p && !later) {
      box.append(el('h3', '', `Level ${p.level}: choose 1 of 3`));
      const row = el('div', 'lvl-picks');
      if (chosen && !p.pick!.includes(chosen)) chosen = null; // the next choice came up
      const things = giftThings([p]);
      for (const t of things) {
        const b = el('button', `lvl-pick ui-card${chosen === t.id ? ' on' : ''}`);
        b.type = 'button';
        b.disabled = busy;
        b.dataset.pick = t.id;
        b.setAttribute('aria-pressed', String(chosen === t.id));
        b.append(pic(t.id), el('span', '', t.name));
        b.addEventListener('click', () => {
          chosen = t.id;
          said = null;
          draw();
        });
        row.append(b);
      }
      box.append(row);
      const take = textButton(chosen ? `Take ${things.find((t) => t.id === chosen)!.name}` : 'Tap one', () => void (chosen && run(() => pick(p.level, chosen!))), 'primary lvl-take');
      take.disabled = busy || chosen === null;
      const foot = el('div', 'lvl-foot');
      const off = textButton('Later', () => {
        later = true;
        chosen = null;
        said = null;
        draw();
      }, 'lvl-later');
      foot.append(off, take);
      box.append(foot);
      return box;
    }
    const next = c.rows.find((r) => r.state === 'ahead');
    if (next) box.append(el('h3', '', 'Next gift'), line(next));
    else box.append(el('h3', '', 'The top level'), el('div', 'lvl-gives', 'You reached every level.'));
    if (p) box.append(textButton(`Choose your gift (${c.picks.length})`, () => {
      later = false;
      draw();
    }, 'lvl-later'));
    return box;
  };

  function draw(): void {
    if (!card) return;
    const c = card;
    const head = el('div', 'lvl-head');
    head.append(el('div', 'lvl-now', `Level ${c.level}`));
    if (c.title) head.append(el('div', 'lvl-title', c.title));
    if (c.xp) {
      const bar = el('div', 'skin-bar lvl-bar');
      const fill = el('i');
      fill.style.width = `${Math.min(100, Math.round((c.xp.have / Math.max(1, c.xp.need)) * 100))}%`;
      bar.append(fill);
      head.append(bar, el('div', 'lvl-xp', `${c.xp.have.toLocaleString('en-US')} / ${c.xp.need.toLocaleString('en-US')} xp`));
    }
    const nodes: HTMLElement[] = [head, giftBox(c)];
    const first = c.rows.find((r) => r.state === 'ahead');
    const waits = c.ready.length > 0 || (c.picks.length > 0 && !later);
    if (c.nextMilestone && (waits || c.nextMilestone !== first)) nodes.push(el('h3', 'lvl-sub', 'Next milestone'), line(c.nextMilestone));
    // The short list leaves out what is on the card already.
    const open = c.rows.filter((r) => r.state === 'later' || (r.state === 'ahead' && r !== c.nextMilestone && (waits || r !== first)));
    const rows = all ? c.rows : open.slice(0, ROWS_SHORT);
    if (rows.length > 0) nodes.push(el('h3', 'lvl-sub', all ? 'All levels' : 'Levels'), ...rows.map(line));
    const more = textButton(all ? 'Show less' : 'Show all levels', () => {
      all = !all;
      draw();
    }, 'lvl-more');
    nodes.push(more);
    const top = shell.body.scrollTop;
    shell.body.replaceChildren(...nodes);
    shell.body.scrollTop = top;
  }

  return {
    el: shell.el,
    refresh(next) {
      card = next;
      draw();
    },
    opened() {
      later = false;
      all = false;
      chosen = null;
      said = null;
      shell.body.scrollTop = 0;
    },
  };
}
