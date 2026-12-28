// G4 REGULARS (3D): a name tag with a small crown over every regular in the tavern (HTML over the world, placed each frame, taps go through),
// a toast when a regular walks in (first meeting or a return), and the "Regulars" fold in the bar's Menu panel (who you met, what they love,
// whether it is on the menu now). No rules here: guests carry Guest.regular, visits are Player.seen (shared/src/regulars.ts).
import { placedMarkOf } from '../core/worldMarkStore.ts';
import { ORDERS_LEARN_RENOWN } from '../../ui/ordersStripLogic.ts';
import { guideSpeaking } from '../game/guideVoice.ts';
import { MARK, MARK_HUD_PAD, markThing } from '../core/worldMarks.ts';
import type * as THREE from 'three';
import { HEARTS_MAX, isDrinkId, keepsakeGiven, REGULARS, regularHearts, regularOf, regularRows, readingMs, regularVisits, requestDue, riddleOpen, storyTold } from '@pixel-hotel/shared';
import { RIDDLE_MARK_TOP } from './riddle3d.ts';
import { hushLine } from './lineTurn.ts';
import { el } from '../../ui/dom.ts';
import { heartRow } from '../../ui/regularHearts.ts';
import type { Toast } from '../../ui/toast.ts';
import { heartsUpText, keepsakeText, regularArrivalText, regularsFoldTitle, regularTagText, storyStepText, tagLeft } from './regularsText.ts';
import { createEveningCard, type EveningCardHooks } from './eveningGuest3d.ts';
import { createTonightList, nightPlan, showTonightFaces, type PrepareFavourite } from './tonight.ts';
import { type Box, tagDodgeX } from './tagDodge.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Regulars3dHooks {
  store: TavernStore;
  toast: Toast;
  /** Screen spot (CSS px) of a world point. */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** A guest's head (world units), null when not drawn. */
  headOf(id: number): THREE.Vector3 | null;
  /** The ids guests can order now (menu rows on and in stock). */
  menuIds(): string[];
  prepareFavourite?: PrepareFavourite;
  /** GUEST OF THE EVENING: the card on top of the fold (eveningGuest3d.ts); absent = no card. */
  evening?: Pick<EveningCardHooks, 'api' | 'changed'>;
  /** TAVERN 19 DEC C: screen rects (viewport CSS px) a tag keeps clear of (the pour gauge); a tag slides aside or hides (tagDodge.ts). */
  avoid?(): readonly Box[];
}

/** A tiny pixel crown (inline SVG, 7 x 5 px art, crisp), so no font glyph is needed. Class hooks for the artist: regular-tag, regular-crown, regular-name. */
function crown(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 7 5');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', 'regular-crown');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'width:14px;height:10px;margin-right:3px;vertical-align:-1px';
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M0 0h1v1h1v1h1V0h1v2h1V1h1V0h1v5H0z');
  path.setAttribute('fill', '#feae34');
  svg.append(path);
  return svg;
}

/** The gap between an order mark and the name above it (CSS px). */
const NAME_OVER_MARK_PX = 3;
/** RG2: how long the hearts show over a regular's head when they walk in or grow a heart (ms). */
export const HEARTS_SHOW_MS = 4500;
/** T13B-14: a tag's height (CSS px: 12 px text + padding) and how often the top bar's bottom is read (ms). */
const TAG_H_PX = 18;
const BAND_READ_MS = 500;
/** TAVERN 19 DEC B: a regular's own line (B5 they notice, B8 they point, B13 keepsake) sits in the name tag, above the name, for its reading time. */
const LINE_CSS = 'display:block;white-space:normal;width:max-content;max-width:min(200px,70vw);margin:0 auto 3px;font-size:12px;line-height:1.25;color:#fff;text-align:center';
/** How long a line waits for its tag to appear (the say event can come a step before the tag is made), ms. */
const LINE_WAIT_MS = 2000;
/** TAVERN 19 DEC C: lines said within this many ms of each other count as one batch (one tavern step): the later one waits its turn. */
const SAME_BATCH_MS = 250;
const TAG_CSS = 'position:absolute;transform:translate(-50%,-100%);white-space:nowrap;font:inherit;font-size:12px;line-height:1;padding:2px 5px;border-radius:6px;background:rgba(24,20,37,0.78);color:#feae34;pointer-events:none';

export function setupRegulars3d(ui: HTMLElement, h: Regulars3dHooks) {
  const layer = el('div', 'regular-tags');
  layer.style.cssText = 'position:absolute;inset:0;z-index:12;pointer-events:none;overflow:hidden';
  ui.append(layer);
  const tags = new Map<number, HTMLElement>();
  /** TAVERN 19 DEC B: per guest id, the line shown in the tag and until when (performance.now ms); `at` = when it was said. */
  const lines = new Map<number, { text: string; at: number; said: number; until: number }>();
  /** T13B-14 (tester 13 Dec B: a regular's name tag sat over the OPEN sign): the top bar's bottom, read twice a second like the world marks. */
  let band = 0;
  let bandAt = -Infinity;
  const bandBottom = (now: number): number => {
    if (now - bandAt >= BAND_READ_MS) {
      bandAt = now;
      const top = document.querySelector<HTMLElement>('.hud3d-top');
      band = top && top.offsetParent !== null ? Math.max(top.getBoundingClientRect().bottom, document.querySelector('.hud3d-sign')?.getBoundingClientRect().bottom ?? 0) : 0;
    }
    return band;
  };
  /** Slice A: first-meeting toasts that wait while the guide card speaks (never two voices at once). */
  const waiting: string[] = [];
  const flushWaiting = (): void => {
    while (waiting.length > 0 && !guideSpeaking(performance.now())) h.toast(waiting.shift()!);
  };
  /** Guest ids already greeted with a toast this session (one toast per visit). */
  const greeted = new Set<number>();
  let first = true;
  /** RG2: per guest id, until when the hearts show over the head (performance.now ms). */
  const heartsUntil = new Map<number, number>();
  /** RG2: what we last knew of each regular (hearts, story steps told, keepsake given), to toast a change once. */
  const knowNow = (id: string) => {
    const r = regularOf(id)!;
    const seen = h.store.player.seen;
    return { hearts: regularHearts(seen, id), told: storyTold(seen, r), keepsake: keepsakeGiven(seen, r) };
  };
  const known = new Map(REGULARS.map((r) => [r.id, knowNow(r.id)] as const));
  /** GUEST OF THE EVENING: per regular, the story step and keepsake its card already told: no toast repeats them. */
  const onCard = new Map<string, { step: number; keepsake: boolean }>();
  const showHearts = (guestId: number, regId: string): void => {
    const tag = tags.get(guestId);
    if (!tag) return;
    tag.querySelector('.regular-hearts')?.replaceWith(heartRow(regularHearts(h.store.player.seen, regId), HEARTS_MAX));
    heartsUntil.set(guestId, performance.now() + HEARTS_SHOW_MS);
  };

  const sync = (): void => {
    const here = h.store.view.guests.filter((g) => g.regular && g.phase !== 'leave');
    const ids = new Set(here.map((g) => g.id));
    for (const [id, tag] of tags) {
      if (!ids.has(id)) {
        tag.remove();
        tags.delete(id);
        lines.delete(id);
        heartsUntil.delete(id);
      }
    }
    for (const g of here) {
      const r = regularOf(g.regular);
      if (!r) continue;
      if (!tags.has(g.id)) {
        const tag = el('div', 'regular-tag');
        tag.style.cssText = TAG_CSS;
        const hearts = heartRow(regularHearts(h.store.player.seen, r.id), HEARTS_MAX);
        hearts.style.display = 'none';
        hearts.style.marginLeft = '4px';
        tag.append(crown(), el('span', 'regular-name', regularTagText(r)), hearts);
        tags.set(g.id, tag);
        layer.append(tag);
        // RG2: walking in, their hearts show a moment (not for those already inside when the view first loads).
        if (!first) showHearts(g.id, r.id);
      }
      // The toast once per visit; regulars already inside when the tavern view first loads (a reload) are not announced.
      if (!greeted.has(g.id)) {
        greeted.add(g.id);
        // CR8 (cold reader 8 Dec: "Hob Wicket is back" on the very first day): no regular toasts while the tavern is new (first minutes focus).
        // Slice A: a FIRST meeting is always told (the first regular comes right after the teaching serves), once the guide card is quiet.
        const visits = regularVisits(h.store.player.seen, r.id);
        if (!first && visits <= 1) waiting.push(regularArrivalText(r, visits));
        // Guests voice their own request. Don't repeat it or suggest a different favourite.
        else if (!first && h.store.view.renown.renown >= ORDERS_LEARN_RENOWN && !requestDue(h.store.player.seen, r)) {
          if (g.kind2 === 'bar' && !isDrinkId(r.favourite)) h.toast(`${r.name} is back at the bar.`);
          else h.toast(regularArrivalText(r, visits));
        }
      }
    }
    // RG2: a heart, a story step or the keepsake since the last change: one toast each, and the hearts show over their head.
    for (const r of REGULARS) {
      const was = known.get(r.id)!;
      const now = knowNow(r.id);
      if (now.hearts === was.hearts && now.told === was.told && now.keepsake === was.keepsake) continue;
      known.set(r.id, now);
      if (now.hearts > was.hearts && now.hearts > 1) h.toast(heartsUpText(r, now.hearts));
      const card = onCard.get(r.id);
      if (now.told > was.told && now.told > (card?.step ?? 0)) h.toast(storyStepText(r, now.told, r.story?.length ?? 0));
      if (now.keepsake && !was.keepsake && r.keepsake && !card?.keepsake) h.toast(keepsakeText(r, r.keepsake));
      for (const g of here) if (g.regular === r.id) showHearts(g.id, r.id);
    }
    first = false;
    flushWaiting();
  };
  h.store.onChange(sync);
  sync();

  const drawRegulars = createTonightList();
  const evening = h.evening ? createEveningCard({
    ...h.evening, toast: h.toast, faces: showTonightFaces,
    told: (g) => { if (g.step !== null) onCard.set(g.regularId, { step: g.step, keepsake: g.keepsake !== null }); },
  }) : null;
  /** The "Regulars" fold in the bar's Menu panel (menuGroups3d puts it after the renown row). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let fold = panel.querySelector<HTMLDetailsElement>('details.regulars-fold');
    if (!fold) {
      fold = document.createElement('details');
      fold.className = 'menu-fold regulars-fold';
      fold.append(document.createElement('summary'), el('div', 'evening-guest'), el('div', 'regulars-list'));
      // Only a newly opened fold moves the menu. Leave the player's scroll alone on later refreshes.
      const details = fold;
      details.addEventListener('toggle', () => {
        if (!details.open) return;
        showTonightFaces(details);
        if (details.querySelector('.regular-row:focus')) return;
        const body = details.closest<HTMLElement>('.panel-body');
        if (!body || !body.clientHeight) return;
        const panel = body.getBoundingClientRect();
        // Start at the heading so finds stay visible even when there's no Tonight section.
        const bounds = details.getBoundingClientRect();
        if (bounds.top < panel.top + 16 || bounds.bottom > panel.bottom - 16) {
          body.scrollTop += bounds.top - panel.top - 16;
        }
      });
      list.parentElement.insertBefore(fold, list);
    }
    const menu = h.menuIds();
    const rows = regularRows(h.store.player.seen, menu);
    fold.querySelector('summary')!.textContent = regularsFoldTitle(rows);
    const card = fold.querySelector<HTMLElement>('.evening-guest');
    if (card && evening) evening.draw(card);
    drawRegulars(fold.querySelector<HTMLElement>('.regulars-list')!, Date.now(), h.store.player.seen, rows, menu,
      h.prepareFavourite, h.store.inv.materials, h.store.view.guests);
  };

  /** TAVERN 19 DEC B: puts (or clears) the line in a guest's tag. */
  const showLine = (tag: HTMLElement, text: string | null): void => {
    let line = tag.querySelector<HTMLElement>('.regular-line');
    if (text === null) {
      line?.remove();
      return;
    }
    if (!line) {
      line = el('div', 'regular-line');
      line.style.cssText = LINE_CSS;
      tag.prepend(line);
    }
    if (line.textContent !== text) line.textContent = text;
  };

  return {
    decorateMenu,
    nightPlan() {
      const { nightCard, guests } = h.store.view;
      return nightCard && nightPlan(nightCard, Date.now(), h.store.player.seen, h.menuIds(), h.prepareFavourite, guests);
    },
    /** TAVERN 19 DEC B: a regular said a line (a tavern 'say' event): it shows in their name tag, above the name, at reading pace. */
    say(guestId: number, text: string): void {
      const now = performance.now();
      // TAVERN 19 DEC C (B4 chat, friend lines): a line said in the same batch as another regular's waits for that one to be read,
      // so an opener and its reply show one after the other (never two said lines at once).
      let start = now;
      for (const [id, l] of lines) if (id !== guestId && now - l.said < SAME_BATCH_MS) start = Math.max(start, l.until);
      lines.set(guestId, { text, at: start, said: now, until: start + readingMs(text) });
    },
    /** Every frame: the tags follow the heads. */
    update(): void {
      if (waiting.length > 0) flushWaiting();
      const nowMs = performance.now();
      // TAVERN 19 DEC C: the pour gauge's rects in layer px (read once a frame, only while the gauge shows and a tag is out).
      const avoidRaw = tags.size > 0 ? (h.avoid?.() ?? []) : [];
      let avoid: Box[] = [];
      if (avoidRaw.length > 0) {
        const o = layer.getBoundingClientRect();
        avoid = avoidRaw.map((r) => ({ left: r.left - o.left, right: r.right - o.left, top: r.top - o.top, bottom: r.bottom - o.top }));
      }
      for (const [id, l] of lines) if (!tags.has(id) && nowMs - l.at > LINE_WAIT_MS) lines.delete(id);
      // CALM SCREEN 20 DEC: one text at a time: while a toast shows, the guide card is open or the pour meter is up, a said line waits its
      // turn (lineTurn.ts).
      if (lines.size > 0) {
        // FIRST MINUTES 20 DEC: also while the guide teaches a hands-on step (#ui.g2-teach, progress3d.ts guideTeaching).
        const hushed = ui.classList.contains('toast-lane') || ui.classList.contains('home-due') || ui.classList.contains('g2-teach') || ui.querySelector('.g2.open:not([hidden]), .pour3d:not([hidden])') !== null;
        for (const [id, l] of lines) {
          const next = hushLine(l, nowMs, hushed, readingMs(l.text));
          if (next === null) lines.delete(id);
          else if (next !== l) lines.set(id, next);
        }
      }
      for (const [id, tag] of tags) {
        const head = h.headOf(id);
        if (!head) {
          tag.style.display = 'none';
          continue;
        }
        // "The usual" (or a riddle): the '?' floats over the head instead of an order mark; the name sits above the '?'.
        const asking = riddleOpen(h.store.view.guests.find((g) => g.id === id)?.order ?? null);
        head.y += asking ? RIDDLE_MARK_TOP : 0.35;
        const p = h.toScreen(head);
        // WORLD MARKS (4 Dec): a guest's order mark hangs over the same head: the name sits just above it, never on it.
        const mark = placedMarkOf(markThing('guest', id));
        const y = mark ? Math.min(p.y, mark.y - MARK.order / 2 - NAME_OVER_MARK_PX) : p.y;
        // Under the top bar (the OPEN sign, the gem pill) a tag hides, as the order marks do (worldMarks placeMark, MARK_HUD_PAD).
        // TAVERN 19 DEC B: a tag with a said line is taller: its real height counts (0 while hidden, so at least the one-row height).
        if (y - Math.max(TAG_H_PX, tag.offsetHeight) < bandBottom(performance.now()) + MARK_HUD_PAD) {
          tag.style.display = 'none';
          continue;
        }
        // 18E-7 (tester 18 Dec E: 'ob Wicket' cut at the left edge): a head off screen hides its tag; one near an edge keeps the whole tag in.
        const x = mark ? mark.x : p.x;
        const w = layer.clientWidth;
        if (x < 0 || x > w) {
          tag.style.display = 'none';
          continue;
        }
        tag.style.display = '';
        const said = lines.get(id);
        if (said && said.until <= performance.now()) lines.delete(id);
        showLine(tag, said && said.at <= nowMs && said.until > performance.now() ? said.text : null);
        const hearts = tag.querySelector<HTMLElement>('.regular-hearts');
        if (hearts) hearts.style.display = (heartsUntil.get(id) ?? 0) > performance.now() ? '' : 'none';
        let cx = tagLeft(x, tag.offsetWidth, w);
        if (avoid.length > 0) {
          // The tag hangs from its bottom centre (translate -50%, -100%).
          const tw = tag.offsetWidth;
          const th = tag.offsetHeight;
          const dx = tagDodgeX({ left: cx - tw / 2, right: cx + tw / 2, top: y - th, bottom: y }, avoid, w);
          if (dx === null) {
            tag.style.display = 'none';
            continue;
          }
          cx += dx;
        }
        tag.style.left = `${Math.round(cx)}px`;
        tag.style.top = `${Math.round(y)}px`;
      }
    },
  };
}
