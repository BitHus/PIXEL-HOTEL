// EI-U1 WARDROBE PANEL + FH1 SAVED OUTFITS (D24 SHOW OFF): a side panel (ui/panelShell.ts, one open at a time) opened from the Menu
// tile 'Wardrobe'. Top: four outfit cards (Wear / Save, kept on this device). Then every owned piece per slot in the slot grammar
// (rank frame, count bottom-right; a worn piece gets the gold bar), tap = wear / take off; the line under the cards names the last
// piece (rank, copies, spares). Bottom: the outfit sets with owned / worn progress. No rules here: wardrobeModel3d.ts decides the
// look, the caller saves it through api.setLook and answers with the look that was SAVED (a refused look comes back unchanged).
// T15D-13 (18 Dec): the panel covered the room, so a wear / take off showed nothing. A fixed DRESSING ROW above the scrolling list:
// a live figure (preview3d.ts, made on open, freed on close), the outfits and the line about the last piece.
// R21-LOOK-W7 (27 Dec) THE DOLL IS THE STAR: the figure has the whole width (about 200 px tall, swipe to turn); under it ONE row of round
// outfit buttons, each the doll in that outfit (tap = wear, a free one = save what you wear, Save then a round = replace it); a set is
// one doll wearing all of it. The how-to-earn lines moved below the pieces.
// 19 Dec: a calm SPARES view (toggle above the pieces: only pieces held more than once, the cell count = spares; nothing is sold) and
// a MINE GEAR line (the worn forge pieces and what each does on the next mine visit; also on the tap line of such a piece).
import './charMaker3d.css';
import './wardrobe3d.css';
import { CLOTHING_SETS, TIDY_ENABLED, TRAY_MAX, getClothing, lastTableProgress, setNotice, setNoticeText, type SeenMap, paletteColor, tidyLook, wornClothing, type AvatarLook, type Rank } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { mineGearLine } from '../../ui/itemCard.ts';
import { clothingIconUrl } from '../../ui/itemIcon.ts';
import { dyeClothes } from './clothingDye.ts';
import { panelShell } from '../../ui/panelShell.ts';
import { buildSlot } from '../../ui/slot.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import { createLookPreview, type LookPreview } from './preview3d.ts';
import { pieceView } from './thumbCrops.ts';
import { disposeThumbs, thumbOf } from './thumbs3d.ts';
import { applyOutfit, captureOutfit, lookInSet, OUTFIT_SLOTS, outfitPieceCount, setLines, spareGroups, spareTotal, togglePiece, wardrobeGroups, wearOwnedSet, wornMineGear, type Outfit } from './wardrobeModel3d.ts';

const RANK_WORD: Readonly<Record<Rank, string>> = { common: 'common', rare: 'rare', ultra_rare: 'ultra rare', legendary: 'legendary' };
/** The doll pictures are drawn at twice their size on screen (sharp on a phone). */
const THUMB_PX = 192;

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
  /** False = the device did not keep them. */
  saveOutfits(list: readonly (Outfit | null)[]): boolean;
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
  const head = el('div', 'wd3d-head');
  head.append(figure, outfitsRow, info);
  shell.frame.insertBefore(head, shell.body);
  shell.body.append(mine, viewBar, pieces, deed, route, sets);
  let preview: LookPreview | null = null;

  let wardrobe: Readonly<Record<string, number>> = {};
  let look: AvatarLook | null = null;
  /** Save was tapped: the next round button keeps what you wear. */
  let saving = false;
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
      await dyeClothes(saved); // a kept outfit can bring other cloth colours
      preview?.setLook(saved);
      if (ok) preview?.cheer();
      done(ok);
    } finally {
      busy = false;
      draw();
    }
  };

  // The doll pictures are made one per frame, so opening the panel never stalls; the small renderer goes once all are done.
  let jobs: { img: HTMLImageElement; make: () => string }[] = [];
  let jobFrame = 0;
  const work = (): void => {
    jobFrame = 0;
    const job = jobs.shift();
    if (!job) return disposeThumbs();
    if (job.img.isConnected) job.img.src = job.make();
    jobFrame = requestAnimationFrame(work);
  };
  const dollPic = (l: AvatarLook): HTMLImageElement => {
    const img = el('img', 'wd3d-doll');
    img.alt = '';
    img.draggable = false;
    const wide = wornClothing(l).some((id) => pieceView(getClothing(id)?.slot ?? '', id).crop === 'wide');
    jobs.push({ img, make: () => thumbOf(l, wide ? 'wide' : 'full', undefined, THUMB_PX) });
    if (!jobFrame) jobFrame = requestAnimationFrame(work);
    return img;
  };

  const keepAs = (i: number): void => {
    if (!look) return;
    const next = d.loadOutfits();
    next[i] = captureOutfit(look);
    const kept = d.saveOutfits(next);
    saving = false;
    say(kept ? `Saved as outfit ${i + 1}.` : 'Not saved: the storage on this device is full or blocked.');
    drawOutfits();
  };

  const drawOutfits = (): void => {
    const list = d.loadOutfits();
    outfitsRow.replaceChildren();
    outfitsRow.classList.toggle('saving', saving);
    for (let i = 0; i < OUTFIT_SLOTS; i++) {
      const o = list[i] ?? null;
      const put1 = o && look ? applyOutfit(look, o, wardrobe) : null;
      const on = put1 !== null && put1.missing.length === 0 && look !== null && JSON.stringify(captureOutfit(put1.look)) === JSON.stringify(captureOutfit(look));
      const b = el('button', `wd3d-round${o ? '' : ' empty'}${on ? ' on' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-label', !o ? `Save what you wear as outfit ${i + 1}` : saving ? `Replace outfit ${i + 1} with what you wear` : `Wear outfit ${i + 1} (${outfitPieceCount(o)} pieces)`);
      if (o && !saving) b.setAttribute('aria-pressed', String(on));
      if (put1) b.append(dollPic(put1.look), el('span', 'wd3d-round-n', `${i + 1}`));
      else b.append(el('span', 'wd3d-round-add', '+'));
      b.addEventListener('click', () => {
        if (busy) return;
        if (!o || saving) return keepAs(i);
        if (!look) return;
        const { look: next, missing } = applyOutfit(look, o, wardrobe);
        void put(next, (ok) => {
          if (!ok) say(`Outfit ${i + 1} could not be put on.`);
          else if (missing.length > 0) say(`Outfit ${i + 1} on. Missing: ${missing.map((id) => getClothing(id)?.name ?? id).join(', ')}.`);
          else say(`Outfit ${i + 1} on.`);
        });
      });
      outfitsRow.append(b);
    }
    const save = el('button', 'btn small wd3d-save', saving ? 'Cancel' : 'Save');
    save.type = 'button';
    if (!saving) save.setAttribute('aria-label', 'Save what you wear as an outfit');
    save.addEventListener('click', () => {
      saving = !saving;
      say(saving ? 'Tap a round to keep what you wear there.' : 'Tap a piece to wear it or take it off.');
      drawOutfits();
    });
    outfitsRow.append(save);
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
    for (const { set, progress } of setLines(wardrobe, look)) {
      const row = el('div', `wd3d-set${progress.complete ? ' complete' : ''}`);
      row.style.setProperty('--set-color', paletteColor(set.color));
      const bar = el('div', 'wd3d-set-bar');
      const fill = el('span', 'wd3d-set-fill');
      fill.style.width = `${Math.round((progress.owned / Math.max(1, progress.total)) * 100)}%`;
      bar.append(fill);
      const text = progress.complete ? 'worn: full set' : `${progress.owned}/${progress.total} ${progress.worn > 0 ? `owned, ${progress.worn} on` : 'owned'}`;
      row.append(el('span', 'wd3d-set-name', set.name), el('span', 'wd3d-set-text', text), bar);
      const missing = set.pieces.filter((id) => (wardrobe[id] ?? 0) <= 0).map((id) => getClothing(id)?.name ?? id);
      const pic = el('div', 'wd3d-set-pic');
      pic.append(dollPic(lookInSet(look, set)));
      row.prepend(pic);
      if (missing.length) row.append(el('div', 'wd3d-missing', 'Missing ' + missing.join(', ')));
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
        row.append(wear);
      }
      sets.append(row);
    }
  };

  const draw = (): void => {
    jobs = [];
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
      saving = false;
      sparesOnly = false;
      say('Tap a piece to wear it or take it off.');
      preview?.dispose();
      preview = createLookPreview('wd3d-preview', look, 1, true);
      figure.replaceChildren(preview.el);
      draw();

    },
    closed() {
      preview?.dispose();
      preview = null;
      jobs = [];
    },
  };
}

