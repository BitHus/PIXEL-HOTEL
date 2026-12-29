// LEARNING RECIPES in the 3D client (vault 'Recepten vrijspelen'): the recipe book panel, its ways in (stove, barrel, the Book, the item card) and
// the one card at a calm moment: what you learned, then the pages of a renown step. No rules here: api.getRecipes, claimRenownSteps and
// chooseRecipe decide. With the switch off (recipesOn) nothing of this exists.
import { isMaterialId, recipesOn, type GameAPI, type MaterialId, type RecipeOffer, type TavernView } from '@pixel-hotel/shared';
import { textButton } from '../../ui/dom.ts';
import { setItemCardRecipes } from '../../ui/itemCard.ts';
import { makesWith } from '../../ui/recipeBookModel.ts';
import { createRecipeBook } from '../../ui/recipeBook.ts';
import { showRecipeNews, showRecipePick } from '../../ui/recipeCards.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';

/** At most one recipe card in this long: what comes in between waits and shares the next one. */
export const RECIPE_GAP_MS = 180_000;
/** Hands off the screen for this long before a card comes. */
export const RECIPE_CALM_MS = 1500;
/** A guest who only just ordered goes first; one who waits longer does not hold the card back for good. */
export const RECIPE_ORDER_MS = 45_000;
const POLL_MS = 1500;

export interface MomentFacts {
  now: number;
  /** When the last card closed, null = none yet. */
  lastAt: number | null;
  /** The last touch or key. */
  inputAt: number;
  /** A panel, the menu, a run, a pour, another card. */
  busy: boolean;
  /** Mugs or plates in the hands, or on their way there. */
  carrying: boolean;
  /** Since when an order waits, null = nobody waits. */
  orderSince: number | null;
}
/** May a recipe card come up now? */
export function recipeMoment(f: MomentFacts): boolean {
  if (f.busy || f.carrying || f.now - f.inputAt < RECIPE_CALM_MS) return false;
  if (f.lastAt !== null && f.now - f.lastAt < RECIPE_GAP_MS) return false;
  return f.orderSince === null || f.now - f.orderSince >= RECIPE_ORDER_MS;
}

export interface Recipes3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  where(id: MaterialId): string | null;
  /** The player stands in the tavern or its cellar. */
  inTavern(): boolean;
  /** Walks to a free stove or barrel and opens it with this dish or drink. */
  make(item: string): void;
  tavern(): TavernView;
  busy(): boolean;
  /** Something the player should not lose sight of runs (a mine or crypt run): the item card then only tells. */
  inRun(): boolean;
  sound(): void;
}

export function setupRecipes3d(h: Recipes3dHooks): { tick(now: number): void } {
  if (!recipesOn()) return { tick() {} };
  const { api, ui, panels } = h;

  const book = createRecipeBook(ui, {
    where: h.where,
    make: () => (h.inTavern() ? h.make : null),
    tryPot: async (items) => {
      const result = await api.tryPot(items);
      if (result?.kind === 'learned') {
        h.sound();
        await refresh();
      }
      return result;
    },
    choose: () => {
      panels.close();
      void moment(true);
    },
  });
  const refresh = async (): Promise<void> => {
    const [v, p] = await Promise.all([api.getRecipes(), api.getPlayer()]);
    book.update(v, p);
  };
  panels.add('recipes', book.el, () => void refresh());
  const open = async (to: Parameters<typeof book.turnTo>[0] = {}): Promise<void> => {
    await refresh();
    book.turnTo(to);
    panels.show('recipes');
    book.el.querySelector('.panel-body')!.scrollTop = 0; // setting it while the panel is hidden does nothing
  };
  for (const [panel, tab] of [['.cooking-panel', 'food'], ['.brew-row', 'drinks'], ['.book-panel', 'food']] as const) {
    const b = textButton('Recipe book', () => void open({ tab }), 'recipe-book-btn');
    b.style.minHeight = '44px';
    ui.querySelector(`${panel} .panel-strip`)?.append(b);
  }
  let me: Awaited<ReturnType<GameAPI['getPlayer']>> | null = null;
  setItemCardRecipes({
    makes: (id) => (me && isMaterialId(id) ? makesWith(id, me) : null),
    open: () => (h.inRun() ? null : (page) => void open({ page })),
  });

  // ---------- The card ----------
  let lastAt: number | null = null;
  let inputAt = performance.now();
  let polledAt = -Infinity;
  let orderSince: number | null = null;
  let showing = false;
  let waits = false;
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown'] as const) {
    window.addEventListener(type, (e) => {
      // A mouse that only hovers is no hand at work.
      if (type !== 'pointermove' || (e as PointerEvent).buttons > 0) inputAt = performance.now();
    }, { capture: true, passive: true });
  }

  const choose = async (offer: RecipeOffer): Promise<void> => {
    const picked = await showRecipePick(ui, offer.pages, await api.getPlayer(), h.where);
    if (!picked) return h.toast('The pages wait in your recipe book.');
    if (!(await api.chooseRecipe(picked))) return h.toast('That did not work. Look in your recipe book.');
    h.sound();
    await open({ page: picked });
  };
  /** Everything there is to tell, on one card; then the pages to choose from. */
  async function moment(asked = false): Promise<void> {
    if (showing) return;
    showing = true;
    try {
      const { news } = await api.getRecipes();
      const steps = await api.claimRenownSteps();
      const learned = [...new Set([...news, ...(steps?.claimed.flatMap((c) => c.recipe ?? []) ?? [])])];
      if (learned.length || steps?.tip) {
        h.sound();
        const answer = await showRecipeNews(ui, learned, await api.getPlayer(), h.where, steps?.tip ?? null);
        await api.seeRecipeNews();
        if (answer === 'open') {
          lastAt = performance.now();
          return void (await open(learned.length === 1 ? { page: learned[0]! } : {}));
        }
      }
      if (steps?.offer) await choose(steps.offer);
      else if (asked && !learned.length) await open();
    } finally {
      lastAt = performance.now();
      waits = false;
      showing = false;
    }
  }

  return {
    tick(now) {
      if (now - polledAt >= POLL_MS) {
        polledAt = now;
        void Promise.all([api.getRecipes(), api.getPlayer()]).then(([v, p]) => {
          me = p;
          waits = v.news.length > 0 || v.stepsReady > 0;
          if (panels.open === 'recipes') book.update(v, p);
        });
      }
      const t = h.tavern();
      const waiting = h.inTavern() && t.guests.some((g) => g.phase === 'order' && g.order !== null);
      orderSince = waiting ? (orderSince ?? now) : null;
      if (!waits || showing) return;
      const carrying = t.tray.length > 0 || t.serveQueue.length > 0 || t.toTap === true;
      if (recipeMoment({ now, lastAt, inputAt, busy: h.busy(), carrying, orderSince })) void moment();
    },
  };
}
