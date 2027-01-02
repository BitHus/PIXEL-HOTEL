// OWN WORLDS (vault 'Eigen werelden en wereldslot'): the 'Your worlds' panel, opened from the Your land card on the Worlds map and from the corner
// button of a wild or kept world (no HUD button). One list: your land, the wild world, the worlds you locked. 'Look for a wild world' swaps the
// list for three cards (drawn silhouettes, worldArt.ts): a tap goes there. A second wild world replaces the first: that is asked once, with the
// things that come back to the bag. Also the name of a kept world. No rules here: everything comes from GameAPI (getWorlds, seekWorld, nameWorld).
import { type GameAPI, getMaterialType, type MaterialId, WORLD_NAME_MAX, type WorldCard, type WorldItems, type WorldKind, type WorldProblem, type WorldsView } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { stageOpen } from './stageStore.ts';
import { worldArt } from './worldArt.ts';
import { bindWorlds } from './worldsLinks.ts';
import './worldsPanel3d.css';

export interface WorldsPanelHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  /** Goes to a land (0 = home) from anywhere, under the dusk cover. `first` runs once it is dark and says which land it became (null = stay). */
  go(first: () => Promise<number | null>): void;
}

export const KIND_LINE: Readonly<Record<WorldKind, string>> = {
  island: 'Island: beaches and a stone arch',
  valley: 'River valley: green slopes and fresh water',
  marsh: 'Misty marsh: ponds and a giant old tree',
  heights: 'High crags: steep rock and long views',
  dunes: 'Dunes: warm sand, an oasis, red pillars',
};
const REFUSED: Partial<Record<WorldProblem, string>> = {
  run: 'Finish your run first.',
  off: 'Wild worlds are closed now.',
  no_offer: 'That world is gone. Look again.',
  bad_name: `Use 1 to ${WORLD_NAME_MAX} letters, numbers or spaces.`,
  blocked_name: 'Pick another name.',
};
const refusedText = (p: WorldProblem): string => REFUSED[p] ?? 'That does not work now.';

/** What comes back to the bag, most first: at most `max` kinds, and how many kinds are left out. */
export function returnRows(items: WorldItems, max: number): { rows: { id: MaterialId; n: number }[]; more: number } {
  const all = (Object.entries(items) as [MaterialId, number][]).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
  return { rows: all.slice(0, max), more: Math.max(0, all.length - max) };
}

/** The line under the list about the world lock: what it does and where yours is. */
export function lockLine(v: Pick<WorldsView, 'kept' | 'keptMax' | 'lock'>): string {
  if (v.lock.spare > 0) return 'You have a world lock. Place it in your wild world to keep that world.';
  if (v.kept.length >= v.keptMax) return `You keep ${v.kept.length} of ${v.keptMax} worlds: that is the most.`;
  return `A world lock keeps a wild world for good: ${v.lock.price.toLocaleString('en-US')} gems at Chip & Chisel in town.`;
}

export function setupWorldsPanel(h: WorldsPanelHooks): void {
  const { api, ui, panels, toast } = h;
  const shell = panelShell(ui, 'own-worlds', 'Your worlds');
  let view: WorldsView | null = null;
  let looking = false;
  let busy = false;

  const button = (text: string, cls: string, tap: () => void): HTMLButtonElement => {
    const b = el('button', `btn ${cls}`, text);
    b.type = 'button';
    b.addEventListener('click', tap);
    return b;
  };

  function visit(id: number): void {
    panels.close();
    h.go(async () => id);
  }

  function row(w: WorldCard, line: string): HTMLElement {
    const r = el('div', `ow-row${w.here ? ' here' : ''}`);
    r.dataset.world = String(w.id);
    const text = el('div', 'ow-text');
    text.append(el('div', 'ow-name', w.title), el('div', 'ow-line', line));
    const acts = el('div', 'ow-acts');
    if (w.status === 'kept') acts.append(button(w.name ? 'Rename' : 'Name it', 'quiet ow-rename', () => void askName(w.id, w.name)));
    acts.append(w.here ? el('span', 'plate here-tag', 'Here') : button('Go', 'primary ow-go', () => visit(w.id)));
    r.append(worldArt(w.kind, 2), text, acts);
    return r;
  }

  function list(v: WorldsView): HTMLElement[] {
    const out: HTMLElement[] = [row(v.home, 'Your garden, by the tavern')];
    if (v.wild) out.push(row(v.wild, 'Wild: yours until you look for another'));
    for (const w of v.kept) out.push(row(w, 'Locked: yours for good'));
    const look = button('Look for a wild world', 'ow-look', () => {
      looking = true;
      draw();
      shell.body.scrollTop = 0;
    });
    out.push(look, el('p', 'ow-lock', lockLine(v)));
    return out;
  }

  function offers(v: WorldsView): HTMLElement[] {
    const back = button('Back', 'quiet ow-back', () => {
      looking = false;
      draw();
    });
    const cards = v.offers.map((o) => {
      const b = el('button', 'ow-card');
      b.type = 'button';
      b.dataset.kind = o.kind;
      const text = el('span', 'ow-text');
      text.append(el('span', 'ow-name', o.title), el('span', 'ow-line', KIND_LINE[o.kind]));
      b.append(worldArt(o.kind, 2), text);
      b.addEventListener('click', () => void explore(o.id, o.title));
      return b;
    });
    const say = v.wild ? `Tap one to go there. It takes the place of ${v.wild.title}.` : 'Tap one to go there and look around.';
    return [el('p', 'ow-say', say), ...cards, back];
  }

  function draw(): void {
    if (!view) return;
    shell.title.textContent = looking ? 'Look for a world' : 'Your worlds';
    shell.body.replaceChildren(...(looking ? offers(view) : list(view)));
  }

  async function refresh(): Promise<void> {
    view = await api.getWorlds();
    draw();
  }

  /** What the wild world gives back, as little pictures with their number. */
  function returnsBox(items: WorldItems): HTMLElement {
    const box = el('div', 'ow-returns');
    const { rows, more } = returnRows(items, 8);
    if (rows.length === 0) box.append(el('p', 'ow-line', 'You have nothing standing there.'));
    else {
      box.append(el('p', 'ow-line', 'All you put there comes back to your bag:'));
      const grid = el('div', 'ow-return-grid');
      for (const { id, n } of rows) {
        const cell = el('span', 'ow-return');
        const name = getMaterialType(id).name;
        const img = el('img', '');
        img.src = materialIconUrl(id);
        img.alt = name;
        img.title = name;
        cell.append(img, el('span', '', `x${n}`));
        grid.append(cell);
      }
      box.append(grid);
      if (more > 0) box.append(el('p', 'ow-line', `and ${more} more ${more === 1 ? 'kind' : 'kinds'}.`));
    }
    return box;
  }

  async function explore(offer: string, title: string): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const now = await api.getWorlds();
      if (now.wild) {
        const sure = await confirmBuy(ui, {
          title: 'Leave this world for good?',
          name: now.wild.title,
          detail: `You have one wild world at a time. If you go to ${title}, this one is gone and you cannot come back. A world lock would keep it.`,
          price: null,
          noPrice: true,
          risky: true,
          yes: `Go to ${title}`,
          no: 'Keep it',
          extra: returnsBox(now.returns),
        });
        if (sure !== true) return;
      }
      looking = false;
      panels.close();
      h.go(async () => {
        const res = await api.seekWorld(offer, now.wild !== null);
        if (res.kind === 'found') return res.world.id;
        toast(refusedText(res.problem));
        return null;
      });
    } finally {
      busy = false;
    }
  }

  /** Asks the name of a kept world until it is a good one or the player leaves it. */
  async function askName(id: number, was: string | null, fresh = false): Promise<void> {
    let typed = was ?? '';
    let wrong = '';
    for (;;) {
      const box = el('label', 'ow-name-box');
      const input = el('input', 'ow-input');
      input.type = 'text';
      input.maxLength = WORLD_NAME_MAX;
      input.value = typed;
      input.placeholder = 'Name';
      input.autocomplete = 'off';
      input.setAttribute('aria-label', 'Name of this world');
      input.addEventListener('keydown', (e) => e.stopPropagation()); // the letters are no walking keys
      const note = el('span', `ow-line${wrong ? ' wrong' : ''}`, wrong || `Up to ${WORLD_NAME_MAX} letters, numbers or spaces.`);
      note.setAttribute('role', 'status');
      box.append(input, note);
      const asked = confirmBuy(ui, {
        title: fresh ? 'This world is yours!' : 'Name this world',
        name: 'What do you call it?',
        detail: fresh ? 'It stays, with everything you build. You find it under Your worlds.' : 'You see the name when you arrive and in your list.',
        price: null,
        noPrice: true,
        yes: 'Name it',
        no: fresh ? 'Later' : 'Cancel',
        extra: box,
      });
      if (wrong || !matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true }); // a phone keyboard only on the player's own tap
      if ((await asked) !== true) return;
      typed = input.value;
      const res = await api.nameWorld(id, typed);
      if (res.ok) {
        toast(`This is ${res.world.title} now.`);
        if (panels.open === 'worlds') await refresh();
        return;
      }
      wrong = refusedText(res.problem);
    }
  }

  panels.add('worlds', shell.el, () => {
    looking = false;
    void refresh();
  });

  // The name of the world the player is in, for the map's 'You are at': read again each time a land is entered or left.
  let hereName: string | null = null;
  let on = false;
  const look = async (): Promise<void> => {
    const v = await api.getWorlds();
    on = v.on;
    hereName = [v.wild, ...v.kept].find((w) => w?.here)?.title ?? null;
  };
  void look();
  bindWorlds({
    shown: () => on && stageOpen('worlds'),
    hereName: () => hereName,
    look: () => void look(),
    open: () => void panels.show('worlds'),
    goWild: () => {
      if (!on) return false;
      h.go(async () => {
        const v = await api.getWorlds();
        const has = v.wild ?? v.kept[0];
        if (has) return has.id;
        const offer = v.offers[0];
        const res = offer ? await api.seekWorld(offer.id) : null;
        if (res?.kind === 'found') return res.world.id;
        toast(refusedText(res ? res.problem : 'no_offer'));
        return null;
      });
      return true;
    },
    nameNew: (id) => void askName(id, null, true).then(look),
  });
}
