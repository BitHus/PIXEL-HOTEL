// DC2 SURVEYOR'S TASKS: the Surveyor tab of the Quests panel. Draws the pure board (shared realm/surveyor.ts surveyBoard): a calm line on
// top, then one card per job: a tiny diagram (CSS cells from the data), the title, the line, a where-hint and the progress of the job
// that is open now. Later jobs are dimmed; a ready job has the Claim button. No timers, nothing to buy.
import { SURVEY_DIAGRAM_CELLS, type SurveyBoard, type SurveyDiagram, type SurveyRow } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { moneyWords } from './moneyWord.ts';
import { pixelIcon } from './pixelIcons.ts';

/** The class of one diagram cell, by its data character. */
const CELL_CLASS: Record<string, string> = { '#': 'placed', g: 'ground', '.': 'air', p: 'plant', L: 'lantern', '~': 'gap' };
const CELL_WORD: Record<string, string> = { '#': 'your block', g: 'ground', p: 'plant', L: 'lantern block', '~': 'gap' };

/** The tiny picture: a grid of square cells, rows top to bottom. Decorative: the row's text says the same. */
export function surveyDiagram(d: SurveyDiagram): HTMLElement {
  const box = el('div', `survey-diagram ${d.view}`);
  box.style.setProperty('--cols', String(d.rows[0]?.length ?? 1));
  box.setAttribute('role', 'img');
  const used = [...new Set(d.rows.join(''))].filter((c) => SURVEY_DIAGRAM_CELLS.includes(c) && CELL_WORD[c]);
  box.setAttribute('aria-label', `${d.view === 'top' ? 'Seen from above' : 'Seen from the side'}: ${used.map((c) => CELL_WORD[c]).join(', ')}`);
  for (const row of d.rows) for (const ch of row) box.append(el('i', `survey-cell ${CELL_CLASS[ch] ?? 'air'}`));
  return box;
}

function rewardChip(gems: number): HTMLElement {
  const c = el('span', 'quest-reward');
  c.append(pixelIcon('gem-small'), el('span', '', String(gems)));
  return c;
}

function rowEl(r: SurveyRow, take: (id: string) => void): HTMLElement {
  const d = el('div', `quest-row survey-row ${r.state === 'done' ? 'done' : r.state === 'ready' ? 'ready' : 'todo'} ${r.state}`);
  const pic = el('div', 'survey-pic');
  pic.append(surveyDiagram(r.diagram), el('span', 'survey-view', r.diagram.view === 'top' ? 'from above' : 'from the side'));
  const main = el('div', 'quest-row-main');
  main.append(el('div', 'quest-row-text survey-title', `${r.n}. ${r.title}`));
  if (r.state !== 'later') main.append(el('div', 'survey-line', r.line));
  if (r.state === 'open') {
    main.append(el('div', 'quest-row-where', r.where));
    if (r.target > 1) {
      const meter = el('div', 'quest-meter');
      const bar = el('div', 'skin-bar quest-bar');
      const fill = el('i');
      fill.style.width = `${Math.round((r.progress / r.target) * 100)}%`;
      bar.append(fill);
      meter.append(bar, el('span', 'quest-count', `${r.progress} / ${r.target}`));
      main.append(meter);
    }
  }
  if (r.state === 'ready') main.append(el('div', 'quest-row-where', r.givesLine ?? 'It stands. Well built.'));
  const side = el('div', 'quest-row-side');
  if (r.state === 'done') side.append(el('span', 'quest-stamp', 'Done'));
  else if (r.state === 'ready') {
    const b = textButton('Claim', () => take(r.id), 'primary quest-take');
    b.setAttribute('aria-label', r.gems > 0 ? `Claim ${r.gems} ${moneyWords()}` : 'Claim');
    if (r.gems > 0) b.append(rewardChip(r.gems));
    side.append(b);
  } else if (r.gems > 0) side.append(rewardChip(r.gems));
  d.append(pic, main, side);
  return d;
}

/** The whole tab: the Surveyor's line, the tally and the six cards in their order (a chain reads top to bottom, never re-sorted). */
export function surveyList(board: SurveyBoard, take: (id: string) => void): HTMLElement[] {
  const head = el('div', 'quest-event survey-head');
  head.append(el('h3', 'quest-event-name', board.name), el('div', 'panel-info', board.line));
  const tally = el('div', 'quest-tally');
  const bar = el('div', 'skin-bar quest-bar');
  const fill = el('i');
  fill.style.width = `${Math.round((board.doneCount / Math.max(1, board.rows.length)) * 100)}%`;
  bar.append(fill);
  tally.append(el('span', 'quest-tally-label', 'Jobs'), bar, el('span', 'quest-count', `${board.doneCount} / ${board.rows.length}`));
  return [head, tally, ...board.rows.map((r) => rowEl(r, take))];
}
