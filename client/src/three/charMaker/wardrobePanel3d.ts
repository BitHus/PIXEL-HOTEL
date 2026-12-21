// EI-U1 WARDROBE PANEL + FH1 SAVED OUTFITS (D24 SHOW OFF): a side panel (ui/panelShell.ts, one open at a time) opened from the Menu
// tile 'Wardrobe'. Top: four outfit cards (Wear / Save, kept on this device). Then every owned piece per slot in the slot grammar
// (rank frame, count bottom-right; a worn piece gets the gold bar), tap = wear / take off; the line under the cards names the last
// piece (rank, copies, spares). Bottom: the outfit sets with owned / worn progress. No rules here: wardrobeModel3d.ts decides the
// look, the caller saves it through api.setLook and answers with the look that was SAVED (a refused look comes back unchanged).
// T15D-13 (18 Dec): the panel covered the room, so a wear / take off showed nothing. A fixed DRESSING ROW above the scrolling list:
// a live figure (preview3d.ts, made on open, freed on close) beside the four outfit cards (2 x 2) and the line about the last piece.
// 19 Dec: a calm SPARES view (toggle above the pieces: only pieces held more than once, the cell count = spares; nothing is sold) and
// a MINE GEAR line (the worn forge pieces and what each does on the next mine visit; also on the tap line of such a piece).
import './charMaker3d.css';
import './wardrobe3d.css';
import { CLOTHING_SETS, TIDY_ENABLED, TRAY_MAX, getClothing, lastTableProgress, setNotice, setNoticeText, type SeenMap, paletteColor, tidyLook, wornClothing, type AvatarLook, type Rank } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { mineGearLine } from '../../ui/itemCard.ts';
import { clothingIconUrl } from '../../ui/itemIcon.ts';
import { panelShell } from '../../ui/panelShell.ts';
import { buildSlot } from '../../ui/slot.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import { createLookPreview, type LookPreview } from './preview3d.ts';
import { applyOutfit, captureOutfit, OUTFIT_SLOTS, outfitPieceCount, setLines, spareGroups, spareTotal, togglePiece, wardrobeGroups, wearOwnedSet, wornMineGear, type Outfit } from './wardrobeModel3d.ts';

const RANK_WORD: Readonly<Record<Rank, string>> = { common: 'common', rare: 'rare', ultra_rare: 'ultra rare', legendary: 'legendary' };
/** A second Save tap on a filled card within this time overwrites it. */
const SAVE_CONFIRM_MS = 3000;
/** The figure fills its narrow box (1 = full body plus the whole stage disc, which leaves it small in a 104 px column). */
const FIGURE_ZOOM = 1.4;

export interface WardrobePanel3d {
  readonly el: HTMLElement;
  /** Panel opened: draw with this wardrobe and look. */
  opened(wardrobe: Readonly<Record<string, number>>, look: AvatarLook, seen: SeenMap): void;
  /** Panel closed: the live figure's renderer is freed. */
  closed(): void;
}

export interface WardrobeDeps {
  /** Saves the look (api.setLook + the own avatar) and resolves with the SAVED look. */
  wear(look: AvatarLook): Promise<AvatarLook>;
  loadOutfits(): (Outfit | null)[];
  saveOutfits(list: readonly (Outfit | null)[]): void;
}

const sameLook = (a: AvatarLook, b: AvatarLook): boolean => JSON.stringify(a) === JSON.stringify(b);

export function createWardrobePanel3d(parent: HTMLElement, d: WardrobeDeps): WardrobePanel3d {
  const shell = panelShell(parent, 'wardrobe-panel wd3d', 'Wardrobe');
  const outfitsRow = el('div', 'wd3d-outfits');
  const info = el('div', 'wd3d-info');
  info.setAttribute('aria-live', 'polite');
  const pieces = el('div', 'wd3d-pieces');
  const mine = el('div', 'wd3d-info wd3d-mine');
  const viewBar = el('div', 'wd3d-viewbar');
  const sets = el('div', 'wd3d-sets');
  const deed = el('div', 'wd3d-info');
  const coat = getClothing('last_table_waistcoat');
  const route = el('details', 'wd3d-info wd3d-route');
  route.hidden = true;
  if (coat?.unlock) {
    const title = el('summary');
    title.append(rarityNameEl(coat.name, coat.rank), document.createTextNode(' · How to earn'));
    route.append(title, el('div', '', coat.unlock));
  }
  // The dressing row stays put above the scrolling body (inside the frame, like the header purse), so the figure is always in sight.
  const figure = el('div', 'wd3d-figure');
  figure.setAttribute('aria-hidden', 'true');
  const side = el('div', 'wd3d-side');
  side.append(outfitsRow, info);
  const head = el('div', 'wd3d-head');
  head.append(figure, side);
  shell.frame.insertBefore(head, shell.body);
  shell.body.append(deed, route, mine, viewBar, pieces, sets);
  let preview: LookPreview | null = null;

  let wardrobe: Readonly<Record<string, number>> = {};
  let look: AvatarLook | null = null;
  let armed = -1;
  let armedAt = 0;
  let busy = false;
  /** The spares view is on (reset to the full view on every open). */
  let sparesOnly = false;

  const say = (text: string, node?: HTMLElement): void => {
    info.replaceChildren();
    if (node) info.append(node, document.createTextNode(` ${text}`));
    else info.textContent = text;
  };

  const put = async (next: AvatarLook, done: (saved: boolean) => void): Promise<void> => {
    if (busy || !look) return;
    busy = true;
    try {
      const saved = await d.wear(next);
      const ok = sameLook(saved, tidyLook(next));
      look = saved;
      preview?.setLook(saved);
      if (ok) preview?.cheer();
      done(ok);
    } finally {
      busy = false;
      draw();
    }
  };

  const drawOutfits = (): void => {
    const list = d.loadOutfits();
    outfitsRow.replaceChildren();
    for (let i = 0; i < OUTFIT_SLOTS; i++) {
      const o = list[i] ?? null;
      const card = el('div', `wd3d-outfit${o ? '' : ' empty'}`);
      const wearBtn = el('button', 'btn small wd3d-wear', `${i + 1}`);
      wearBtn.type = 'button';
      wearBtn.disabled = o === null;
      wearBtn.setAttribute('aria-label', o ? `Wear outfit ${i + 1} (${outfitPieceCount(o)} pieces)` : `Outfit ${i + 1}: empty`);
      wearBtn.append(el('span', 'wd3d-outfit-n', o ? `${outfitPieceCount(o)} pcs` : 'empty'));
      wearBtn.addEventListener('click', () => {
        if (!o || !look) return;
        const { look: next, missing } = applyOutfit(look, o, wardrobe);
        void put(next, (ok) => {
          if (!ok) say(`Outfit ${i + 1} could not be put on.`);
          else if (missing.length > 0) say(`Outfit ${i + 1} on. Missing: ${missing.map((id) => getClothing(id)?.name ?? id).join(', ')}.`);
          else say(`Outfit ${i + 1} on.`);
        });
      });
      const saveBtn = el('button', 'btn small wd3d-save', armed === i ? 'Sure?' : 'Save');
      saveBtn.type = 'button';
      saveBtn.setAttribute('aria-label', o ? `Save what you wear over outfit ${i + 1}` : `Save what you wear as outfit ${i + 1}`);
      saveBtn.addEventListener('click', () => {
        if (!look) return;
        const now = performance.now();
        if (o && !(armed === i && now - armedAt < SAVE_CONFIRM_MS)) {
          armed = i;
          armedAt = now;
          say(`Tap Sure? to replace outfit ${i + 1}.`);
          drawOutfits();
          return;
        }
        armed = -1;
        const next = d.loadOutfits();
        next[i] = captureOutfit(look);
        d.saveOutfits(next);
        say(`Saved as outfit ${i + 1}.`);
        drawOutfits();
      });
      card.append(wearBtn, saveBtn);
      outfitsRow.append(card);
    }
  };

  const drawMine = (): void => {
    mine.replaceChildren();
    const gear = look ? wornMineGear(look) : [];
    mine.hidden = gear.length === 0;
    gear.forEach((g, i) => {
      const c = getClothing(g.id);
      const line = el('div', 'wd3d-mine-line');
      line.append(rarityNameEl(c?.name ?? g.id, c?.rank ?? 'rare'), document.createTextNode(` · ${(mineGearLine(g.id) ?? '').replace(/^Worn in the mine: /, '')}`));
      if (i === 0) line.prepend(el('span', 'wd3d-mine-head', 'Mine gear on: '));
      mine.append(line);
    });
  };

  const drawViewBar = (all: number): void => {
    viewBar.replaceChildren();
    if (all === 0 && !sparesOnly) return;
    const mk = (label: string, on: boolean, spares: boolean): HTMLButtonElement => {
      const b = el('button', `btn small wd3d-view${on ? ' on' : ''}`, label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => {
        if (sparesOnly === spares) return;
        sparesOnly = spares;
        say(spares ? 'Spares: copies beyond the one you keep. They stay yours, for trading later.' : 'Tap a piece to wear it or take it off.');
        drawPieces();
      });
      return b;
    };
    viewBar.append(mk('All', !sparesOnly, false), mk(`Spares ${all}`, sparesOnly, true));
  };

  const drawPieces = (): void => {
    pieces.replaceChildren();
    if (!look) return;
    const all = wardrobeGroups(wardrobe, look);
    const total = spareTotal(all);
    if (total === 0) sparesOnly = false;
    drawViewBar(total);
    for (const g of sparesOnly ? spareGroups(all) : all) {
      const sec = el('section', 'wd3d-group');
      const grid = el('div', 'wd3d-grid');
      for (const p of g.pieces) {
        const shown = sparesOnly ? p.spares : p.count;
        const c = buildSlot({ cls: `wd3d-cell${p.worn ? ' worn' : ''}`, icon: clothingIconUrl(p.id), rank: p.rank, count: shown, alwaysCount: sparesOnly, label: sparesOnly ? `${p.name}, ${p.spares} spare${p.worn ? ', worn' : ''}` : `${p.name}, ${p.count}${p.worn ? ', worn' : ''}` });
        c.title = `${p.name}: ${p.count} (${p.spares} spare)${p.worn ? ', worn' : ''}`;
        c.setAttribute('aria-pressed', String(p.worn));
        c.dataset.id = p.id;
        c.addEventListener('click', () => {
          if (!look) return;
          const next = togglePiece(look, p.id);
          const was = look;
          if (!next) return;
          void put(next, (ok) => {
            const line = `${RANK_WORD[p.rank]}, ${p.count} ${p.count === 1 ? 'copy' : 'copies'}, ${p.spares} spare. `;
            const gear = ok && !p.worn ? mineGearLine(p.id) : null;
            const sn = ok && look && was ? setNotice(was, look, wardrobe) : null;
            say(ok ? line + (p.worn ? 'Taken off.' : 'Wearing it.') + (gear ? ` ${gear}` : '') + (sn ? ` ${setNoticeText(sn)}` : '') : `${line}Cannot wear that now.`, rarityNameEl(p.name, p.rank));
          });
        });
        grid.append(c);
      }
      sec.append(el('h3', 'wd3d-group-title', g.label), grid);
      pieces.append(sec);
    }
  };

  const drawSets = (): void => {
    sets.replaceChildren();
    if (!look || CLOTHING_SETS.length === 0) return;
    sets.append(el('h3', 'wd3d-group-title', 'Sets'));
    const worn = new Set(wornClothing(look));
    for (const { set, progress } of setLines(wardrobe, look)) {
      const row = el('div', `wd3d-set${progress.complete ? ' complete' : ''}`);
      row.style.setProperty('--set-color', paletteColor(set.color));
      const bar = el('div', 'wd3d-set-bar');
      const fill = el('span', 'wd3d-set-fill');
      fill.style.width = `${Math.round((progress.owned / Math.max(1, progress.total)) * 100)}%`;
      bar.append(fill);
      const text = progress.complete ? 'worn: full set' : `${progress.owned}/${progress.total} owned, ${progress.worn} worn`;
      row.append(el('span', 'wd3d-set-name', set.name), el('span', 'wd3d-set-text', text), bar);
      const kit = el('div', 'wd3d-kit');
      const missing: string[] = [];
      for (const id of set.pieces) {
        const name = getClothing(id)?.name ?? id;
        const owned = (wardrobe[id] ?? 0) > 0;
        if (!owned) missing.push(name);
        const icon = el('img', owned ? '' : 'missing');
        icon.src = clothingIconUrl(id);
        icon.alt = icon.title = name + (worn.has(id) ? ' (worn)' : owned ? '' : ' (missing)');
        const piece = el('span', worn.has(id) ? 'wd3d-on' : '');
        piece.append(icon);
        kit.append(piece);
      }
      if (progress.owned > progress.worn) {
        const wear = el('button', 'btn small wd3d-kit-wear', missing.length ? 'Wear owned' : 'Wear set');
        wear.type = 'button';
        wear.setAttribute('aria-label', wear.textContent + ' ' + set.name);
        wear.addEventListener('click', () => {
          if (!look || busy) return;
          void put(wearOwnedSet(look, set, wardrobe), (ok) => {
            say(ok ? set.name + ' on. Other slots unchanged.' : 'Could not wear ' + set.name + '.');
          });
        });
        kit.append(wear);
      }
      row.append(kit);
      if (missing.length) row.append(el('div', 'wd3d-missing', 'Missing ' + missing.join(', ')));
      sets.append(row);
    }
  };

  const draw = (): void => {
    drawOutfits();
    drawMine();
    drawPieces();
    drawSets();
  };

  return {
    el: shell.el,
    opened(w, l, seen) {
      const cap = getClothing('last_table_cap');
      deed.hidden = !TIDY_ENABLED || !cap || !!w.last_table_cap || !!seen.last_table_cap;
      if (cap && !deed.hidden) {
        const { dish, drink } = lastTableProgress({ seen });
        const next = dish && drink ? 'Serve the next guest at a freshly wiped seat.'
          : `Serve ${dish ? 'a drink' : drink ? 'a dish' : 'a dish and a drink'} at tables. Finish at a freshly wiped seat.`;
        deed.replaceChildren(rarityNameEl(cap.name, cap.rank), document.createTextNode(` · ${next}`));
      }
      route.hidden = TRAY_MAX < 2 || !coat?.unlock || !!w.last_table_waistcoat || !!seen.last_table_waistcoat;
      route.open = false;
      wardrobe = w;
      look = { ...l };
      armed = -1;
      sparesOnly = false;
      say('Tap a piece to wear it or take it off.');
      preview?.dispose();
      preview = createLookPreview('wd3d-preview', look, FIGURE_ZOOM);
      figure.replaceChildren(preview.el);
      draw();
    },
    closed() {
      preview?.dispose();
      preview = null;
    },
  };
}

