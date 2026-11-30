// PROGRESS in 3D: the 2D progress screens mounted over the canvas and wired to the same GameAPI calls as 2D (game/craftPanels.ts,
// game/hotbarBag.ts, game/tavernLife.ts): Workshop (crafting, blacksmith, forge), Book + rewards, Quests + the quest card (hintBox),
// Skills, Packs (the catalog's Packs tab), the first-steps guide card with replay, and level / xp / gems + the level-up toast in the HUD.
// No rules here: the guide steps tick from API events and a light poll of what the API shows (as game/guideWorld.ts does in 2D).
import '../../ui/quests.css';
import '../../ui/skills.css';
import '../../ui/guide.css';
import '../../ui/guideCard.css';
import '../../ui/highlight.css';
import '../../ui/packsCards.css';
import './progress3d.css';
import * as THREE from 'three';
import {
  CATCH_TYPES, FIRST_TEN_STEPS, GEMS_GAIN_ID, LEVEL_TOTAL_XP, MINE_UNLOCK_LEVEL, firstTenGoal, getFurnitureType, getMaterialType, guestsTrayCanServe, guidePointerKind,
  guideAutoEvents, guideStock, guideWaiting, newEntries, pointsFree, xpForNextLevel,
  type FirstTenStep, type FurnitureItem, type GameAPI, type GuideStock, type Player, type RoomKind, type TavernView,
} from '@pixel-hotel/shared';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { createBookPanel } from '../../ui/bookPanel.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, iconButton } from '../../ui/dom.ts';
import { createFirstTenGuide } from '../../ui/firstTenGuide.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { createGuidePointer } from '../../ui/guidePointer.ts';
import { createHintBox } from '../../ui/hintBox.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import { createQuestPanel } from '../../ui/questPanel.ts';
import { createSkillsPanel } from '../../ui/skillsPanel.ts';
import type { Toast } from '../../ui/toast.ts';
import { createWorkshopPanel, gearEffect, pieceEffect, recipeName } from '../../ui/workshopPanel.ts';

export interface Progress3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  popups: GainPopups;
  /** The HUD's info block (top-left): the level, xp bar and gems go under the gold. */
  info: HTMLElement;
  /** Puts a button into the HUD column (Quests) and into the More menu (the rarer screens). */
  addColumn(b: HTMLElement): void;
  addToMore(b: HTMLElement): void;
  /** Bag, wallet and catalog follow (inventory3d refresh; it calls onPlayer back). */
  refresh(): Promise<void>;
  canvas: HTMLElement;
  roomKind(): RoomKind;
  roomItems(): readonly FurnitureItem[];
  /** World point (3D) of the top of a placed item, null when not in this room. */
  itemTop(uid: number): THREE.Vector3 | null;
  /** World point of the head of the guest the guide means (tavern only), null when none. */
  guestTop(): THREE.Vector3 | null;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** GUIDE PEEK (RUN 3D-1 #4): moves the view by (dx, dy) CSS px like a finger drag, so a hidden guide target comes into the free area. */
  nudge(dx: number, dy: number): void;
  walking(): boolean;
  buildOn(): boolean;
  /** The run on screen: the crypt or the dig mine (null = in a room). */
  runOn(): 'crypt' | 'mine' | null;
}

const FISH_IDS = CATCH_TYPES.map((c) => c.id);
/** Guide peek: the free area a pointed-at target is eased into (CSS px from the screen edges; the arrow needs room above the target). */
const PEEK_TOP = 56;
const PEEK_ARROW = 64;
const PEEK_BOTTOM = 100;
const PEEK_RIGHT = 76;
const PEEK_SIDE = 24;
/** How fast the gap closes (per second, exponential ease: about 0.4 s to settle, the same at any frame rate). */
const PEEK_RATE = 8;

/** One row of the 3D More menu: an icon and a word (44 px high). */
function moreItem(icon: IconName, label: string, title: string, on: () => void): HTMLButtonElement {
  const b = el('button', 'btn small hud3d-more-item');
  b.type = 'button';
  b.title = title;
  b.setAttribute('aria-label', title);
  const dot = el('span', 'new-dot');
  dot.hidden = true;
  b.append(pixelIcon(icon), el('span', '', label), dot);
  b.addEventListener('click', on);
  return b;
}

export function setupProgress3d(h: Progress3dHooks) {
  const { api, ui, panels, toast, popups } = h;
  let player: Player | null = null;
  const after = async (): Promise<void> => {
    await h.refresh();
    await refreshHint();
  };

  // ---------- Workshop (as game/craftPanels.ts) ----------
  const workshop = createWorkshopPanel(ui, {
    craft: (recipe) => {
      void api.craft(recipe.id).then(async (ok) => {
        if (ok) popups.show(ok);
        toast(ok ? `Made: ${recipeName(recipe)}.${recipe.makesKind === 'furniture' ? ' It is in your bag.' : ' It is yours now.'}` : 'You need more materials.');
        await after();
      });
    },
    buy: async (gear) => {
      if (!(await confirmBuy(ui, { name: gear.name, detail: gearEffect(gear), price: gear.price, gold: player?.wallet.gems }))) return;
      const ok = await api.buyGear(gear.id);
      if (ok) popups.show(ok);
      toast(ok ? `${gear.name}: yours.` : 'Not enough gems.');
      await after();
    },
    smelt: (bar) => {
      void api.smelt(bar).then(async (ok) => {
        if (ok) popups.show(ok);
        toast(ok ? `Smelted: ${getMaterialType(bar).name}.` : 'You need 3 ore and the fee.');
        await after();
      });
    },
    forge: async (piece) => {
      const detail = `${pieceEffect(piece)} It replaces what you have now. Uses ${Object.entries(piece.bars)
        .map(([b, n]) => `${n} ${getMaterialType(b as never).name}`)
        .join(' and ')}.`;
      if (!(await confirmBuy(ui, { name: piece.name, detail, price: null, yes: 'Forge' }))) return;
      const ok = await api.forge(piece.id);
      if (ok) popups.show(ok);
      toast(ok ? `${piece.name}: yours forever.` : 'You need more bars.');
      await after();
    },
  });
  panels.add('workshop', workshop.el);

  // ---------- Book ----------
  const book = createBookPanel(ui, (tab, percent) => {
    void api.claimBookReward(tab, percent).then(async (claim) => {
      if (claim !== null) {
        popups.show(claim.gains);
        toast(`Book reward: +${claim.gems} gems.`);
      }
      await after();
    });
  });
  panels.add('book', book.el, () => {
    void api.getPlayer().then(async (p) => {
      book.refresh(p, true);
      await api.bookOpened();
      bookBtn.querySelector<HTMLElement>('.new-dot')!.hidden = true;
    });
  });

  // ---------- Quests + the quest card ----------
  const tz = (): number => new Date().getTimezoneOffset();
  const quests = createQuestPanel(ui, (claimId) => {
    void api.claimQuest(claimId, tz()).then(async (r) => {
      if (r) {
        toast(r.gems > 0 ? `Quest done: +${r.gems} gems.` : 'Quest done.');
        await after();
      }
      await refreshQuests();
    });
  });
  const questBtn = iconButton('quest', 'Quests: daily, events, achievements', () => panels.toggle('quests'), 'quest-btn');
  async function refreshQuests(): Promise<void> {
    const board = await api.getQuestBoard(tz());
    // One guide at a time (RUN 3D-1 #9): while the first steps run, the old quest hint stays out of the Quests panel too.
    quests.refresh(board, panels.open === 'quests' && !guide.state.active ? await api.currentHint() : null);
    questBtn.dataset.ready = board.ready > 0 ? '1' : '0';
    questBtn.classList.toggle('glow', board.ready > 0);
  }
  panels.add('quests', quests.el, () => void refreshQuests());
  const hint = createHintBox(ui, h.info);
  async function refreshHint(): Promise<void> {
    hint.set(await api.currentHint());
    await questGains();
  }
  /** A finished quest pays gems: the popup and a toast (RUN 3D-2 #9: the 8 gems of a first-steps quest landed unseen). */
  async function questGains(): Promise<void> {
    const gains = await api.takeGains();
    popups.show(gains);
    const paid = gains.filter((g) => g.itemId === GEMS_GAIN_ID).reduce((s, g) => s + g.count, 0);
    if (paid > 0) toast(`Quest done: +${paid} gems.`);
  }

  // ---------- Skills ----------
  const skills = createSkillsPanel(ui, {
    buy: (id) => api.buySkill(id),
    unlearn: (id) => api.unlearnSkill(id),
    respec: async () => {
      const before = await api.getSkills();
      const v = await api.respecSkills();
      if (v && before) toast(before.respecCost === 0 ? `Skills reset for free (${v.respecFree} free left). Spend your ${v.free} points again.` : `Skills reset. Spend your ${v.free} points again.`);
      return v;
    },
    gold: () => player?.wallet.gems ?? 0,
    changed: () => void h.refresh(),
  });
  panels.add('skills', skills.el, () => void api.getSkills().then((v) => skills.refresh(v)));

  // ---------- HUD: Quests in the column; Packs, Workshop, Book, Skills, Replay guide in More ----------
  h.addColumn(questBtn);
  panels.onChange(() => {
    questBtn.classList.toggle('on', panels.open === 'quests');
    hint.setCovered(panels.open !== null);
  });
  const packsBtn = moreItem('packs', 'Packs', 'Packs: open card packs with gems', () => {
    panels.show('catalog');
    window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'packs' }));
  });
  const workshopBtn = moreItem('workshop', 'Workshop', 'Workshop: crafting, the Blacksmith and the forge', () => panels.toggle('workshop'));
  const bookBtn = moreItem('journal', 'Book', 'Book: everything you found', () => panels.toggle('book'));
  const skillsBtn = moreItem('skills', 'Skills', 'Skills: spend your skill points', () => panels.toggle('skills'));
  const replayBtn = moreItem('quest', 'First steps', 'Replay the first-steps guide', () => {
    guide.replay();
    walked = false; // the walk step has to be done again, as are the counts a rise proves
    for (const k of Object.keys(last) as (keyof typeof last)[]) last[k] = -1;
    toast('The first steps start again.');
  });
  for (const b of [packsBtn, workshopBtn, bookBtn, skillsBtn, replayBtn]) h.addToMore(b);

  // ---------- Level, xp and (ECON-1) the rare trade gold under the gems; the gold shows only once there is some ----------
  const stats = el('div', 'hud3d-stats');
  const lv = el('span', 'hud3d-lv');
  const xpTrack = el('span', 'hud3d-xp');
  const xpFill = el('i');
  xpTrack.append(xpFill);
  const gems = el('span', 'hud3d-gems');
  stats.append(lv, xpTrack, gems);
  h.info.append(stats);
  let levelSeen = 0;

  /** Every bag / wallet refresh (inventory3d onPlayer) lands here. */
  function onPlayer(p: Player): void {
    player = p;
    if (levelSeen > 0 && p.level > levelSeen) {
      const free = pointsFree(p);
      toast(free > 0 ? `Level ${p.level}! ${free} skill point${free === 1 ? '' : 's'}` : `Level ${p.level}!`);
    }
    levelSeen = p.level;
    const next = xpForNextLevel(p.level);
    const prev = LEVEL_TOTAL_XP[p.level - 1] ?? 0;
    const part = next === null ? 1 : (p.xp - prev) / Math.max(1, next - prev);
    lv.textContent = `Lv ${p.level}`;
    xpFill.style.width = `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%`;
    xpTrack.title = next === null ? `Level ${p.level} (the top level)` : `${p.xp} of ${next} xp for level ${p.level + 1}`;
    gems.textContent = p.wallet.gold > 0 ? `${p.wallet.gold} gold` : '';
    gems.hidden = p.wallet.gold <= 0;
    workshop.refresh(p);
    if (panels.open === 'book') book.refresh(p);
    else bookBtn.querySelector<HTMLElement>('.new-dot')!.hidden = newEntries(p.seen, p.bookOpenedAt).length === 0;
    skillsBtn.querySelector<HTMLElement>('.new-dot')!.hidden = pointsFree(p) === 0;
    // Any change (a buy, a placed piece, a run) may have finished a quest: its gems show now, not at the next panel.
    void questGains();
  }

  // ---------- The first-steps guide (as game/tavernLife.ts + game/guideWorld.ts, without the dungeon and mine) ----------
  const guide = createFirstTenGuide(ui, prefixedStorage(browserStorage()), toast);
  const pointer = createGuidePointer(ui, () => false);
  hint.setHeld(guide.state.active);
  let tv: TavernView | null = null;
  let pouring = false;
  let stock: GuideStock | undefined;
  let walked = false;
  let pressAt = 0;
  let cookAsked = false;
  /** Last polled counts: a rise or fall proves a step. */
  const last = { brews: -1, taps: -1, casks: -1, growing: -1, ripe: -1, walls: -1, fish: -1 };
  api.onTavern((e) => {
    if (e.t === 'pour_ready') pouring = true;
    if (e.t === 'pour_cancel') pouring = false;
    if (e.t === 'poured') {
      pouring = false;
      guide.event('pour');
    }
    if (e.t === 'served') guide.event('serve');
    if (e.t === 'collected') guide.event('coins');
  });
  // Zoom (wheel or two fingers) and hold-walk are seen on the canvas itself; walking comes from the avatar.
  const touches = new Set<number>();
  h.canvas.addEventListener('wheel', () => guide.event('zoom'), { passive: true });
  h.canvas.addEventListener('pointerdown', (e) => {
    touches.add(e.pointerId);
    if (touches.size >= 2) guide.event('zoom');
    pressAt = performance.now();
  });
  const up = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    pressAt = 0;
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  panels.onChange(() => {
    if (panels.open === 'menu') guide.event('menu');
  });
  const rise = (k: keyof typeof last, n: number, step: FirstTenStep, fall?: FirstTenStep): void => {
    if (last[k] >= 0 && n > last[k]) guide.event(step);
    if (fall && last[k] >= 0 && n < last[k]) guide.event(fall);
    last[k] = n;
  };
  async function poll(): Promise<void> {
    // RUN 3D-1 #9: the old quest card stays held for as long as the first steps run (also between steps).
    hint.setHeld(guide.state.active);
    if (!guide.state.active) return;
    if (h.walking()) {
      walked = true;
      if (pressAt > 0 && performance.now() - pressAt > 350) guide.event('holdwalk');
    }
    const [p, inv, t, farm] = await Promise.all([api.getPlayer(), api.getInventory(), api.getTavern(), api.getFarm()]);
    tv = t;
    stock = guideStock({ gems: p.wallet.gems, materials: inv.materials, bagFurniture: inv.furniture, tavern: t });
    rise('brews', t.brews.length, 'barrel', 'collect');
    rise('taps', t.taps.reduce((s, x) => s + x.mugs, 0), 'load');
    rise('casks', t.casks.length, 'cellar');
    rise('growing', farm.growing, 'plant');
    if (last.ripe >= 0 && farm.ripe < last.ripe && farm.growing <= last.growing) guide.event('harvest');
    last.ripe = farm.ripe;
    rise('walls', h.roomItems().filter((i) => getFurnitureType(i.typeId).wall).length, 'wall');
    rise('fish', FISH_IDS.reduce((s, id) => s + ((inv.materials as Record<string, number | undefined>)[id] ?? 0), 0), 'fish');
    const kind = h.roomKind();
    for (const step of guideAutoEvents({ walked, cooking: t.cooks.length > 0, inFarm: kind === 'farm', buildOn: h.buildOn(), inDungeon: h.runOn() === 'crypt', inMine: h.runOn() === 'mine', inLakeside: kind === 'lakeside' })) guide.event(step);
    const waiting = guideWaiting(guide.state, ctx(p));
    guide.refresh(waiting, kind === 'shop' || guide.state.done.length === 0, stock);
    if (!cookAsked && firstTenGoal(guide.state, waiting) === 'stove') {
      cookAsked = true;
      void api.ensureTutorialCookSupplies();
    }
  }
  const ctx = (p: Player) => ({
    brewReady: (tv?.brews ?? []).some((b) => tv !== null && tv.at >= b.readyAt),
    guestWaiting: (tv?.guests ?? []).some((g) => g.seated && g.phase === 'order' && g.order !== null),
    pouring,
    trayServes: tv !== null && guestsTrayCanServe(tv).length > 0,
    coinsOnTable: (tv?.mess ?? []).some((m) => m.coins > 0),
    mineOpen: p.level >= MINE_UNLOCK_LEVEL,
    cellarBuilt: p.cellarRoomId !== undefined && p.cellarRoomId !== null,
    stock,
  });
  window.setInterval(() => void poll(), 250);

  // The pointer: on a HUD button (one in the closed More menu points at More), over a piece of furniture or over the guest; else hidden.
  const button = (label: string): HTMLElement | null => document.querySelector<HTMLElement>(`#ui button[aria-label^="${label}"], #ui button[title^="${label}"]`);
  const shown = (b: HTMLElement): boolean => b.offsetParent !== null && b.getClientRects().length > 0;
  const uiButton = (label: string): HTMLElement | null => {
    const b = button(label);
    if (!b) return null;
    if (shown(b)) return b;
    return b.closest('.more-menu') ? button('More') : null;
  };
  const top = new THREE.Vector3();
  let frameAt = performance.now();
  const frame = (): void => {
    requestAnimationFrame(frame);
    const now = performance.now();
    const dtS = Math.min(0.1, (now - frameAt) / 1000);
    frameAt = now;
    const goal = guide.goal();
    if (goal === null || panels.open !== null || player === null) return pointer.place(null);
    const t = guidePointerKind(goal, ctx(player));
    const menuOpen = ui.querySelector('.more-menu.open') !== null;
    // RUN 3D-1 #10: while the More menu is open only a row inside it is pointed at (a world or HUD target drew over the rows).
    if (t.kind === 'ui') {
      const b = uiButton(t.label);
      return pointer.placeOn(menuOpen && b && !b.closest('.more-menu') ? null : b);
    }
    if (menuOpen) return pointer.place(null);
    const typeId = t.kind === 'furniture' ? t.typeId : t.kind === 'stand' ? 'tap_stand' : null;
    const item = typeId ? h.roomItems().find((i) => i.typeId === typeId) : undefined;
    const v = t.kind === 'guest' ? (h.roomKind() === 'shop' ? h.guestTop() : null) : item ? h.itemTop(item.uid) : null;
    if (!v) return pointer.place(null);
    top.copy(v);
    const s = h.toScreen(top);
    pointer.place({ x: s.x, y: s.y - 6 });
    // GUIDE PEEK (RUN 3D-1 #4): while the avatar stands and nothing is pressed, a target under the guide card, the HUD column
    // or the hotbar eases into the free area (a share of the gap per frame; the next walk's follow takes the view back).
    if (h.walking() || pressAt > 0 || h.runOn() !== null) return;
    const card = ui.querySelector<HTMLElement>('.first-ten');
    const cr = card && !card.hidden ? card.getBoundingClientRect() : null;
    const cardBottom = cr && s.x > cr.left - PEEK_SIDE && s.x < cr.right + PEEK_SIDE ? cr.bottom : 0;
    const minY = Math.max(PEEK_TOP, cardBottom) + PEEK_ARROW;
    const maxY = innerHeight - PEEK_BOTTOM;
    const maxX = innerWidth - PEEK_RIGHT;
    const dy = s.y < minY ? minY - s.y : s.y > maxY ? maxY - s.y : 0;
    const dx = s.x < PEEK_SIDE ? PEEK_SIDE - s.x : s.x > maxX ? maxX - s.x : 0;
    const k = 1 - Math.exp(-dtS * PEEK_RATE);
    if (Math.abs(dx) + Math.abs(dy) > 1) h.nudge(dx * k, dy * k);
  };
  requestAnimationFrame(frame);

  void refreshQuests();
  void refreshHint();
  window.setInterval(() => void refreshQuests(), 5000);
  return { onPlayer, guide, refreshHint, steps: FIRST_TEN_STEPS.length };
}

export type Progress3d = ReturnType<typeof setupProgress3d>;
