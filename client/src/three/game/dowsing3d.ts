// RB6 DOWSING LANTERN (shared/src/dowsing.ts, docs/RESEARCH-RARE-BLOCKS-19DEC.md item 13): while the bag holds a dowsing lantern and you are
// in the mine or on your land, a small lantern at the left edge glows brighter the nearer a rare spot is (a rare cave node; wild rock that
// can hide live cinder or gilt). The first time it wakes in a visit it says one line. It only shows: the rule is shared mineDowse /
// landDowse, asked every DOWSE_EVERY_MS; the bag is asked every BAG_POLL_MS. Look only (no save, no money, nothing spent).
// VERIFY 20 DEC (owner: the screen is too busy): the lantern shows ONLY while it glows (a dark lantern drew an empty HUD box all visit),
// as the bag picture itself (sprites/icons/dowsing_lantern.png) with a cyan halo, no frame.
// ART HOOK: the element is .dowse-lantern with a child img .dowse-flame; its brightness is the CSS variable --dowse (0..1) and
// data-what names what it feels ('crystal', 'gold_vein', 'diamond', 'cinder_seed', 'gilt_seed'). Look in dowsing3d.css.
import './dowsing3d.css';
import { DOWSE_EVERY_MS, DOWSE_ITEM, hasDowsingLantern, landDowse, mineDowse, dowseLine, type Dowse, type GameAPI, type MaterialId, type RealmGrid } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';

export interface Dowsing3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  /** True while a mine visit is on (its run is the api's run). */
  inMine(): boolean;
  /** The land grid and the avatar's cell while on the land, else null (realm3d.ts dowseProbe). */
  land(): { grid: RealmGrid; cell: { x: number; y: number; z: number } } | null;
  toast(text: string): void;
}

export interface Dowsing3d {
  tick(now: number): void;
  /** e2e: the last reading (null = hidden). */
  reading(): Dowse | null;
}

/** How often the bag is asked whether a lantern is in it (ms). */
const BAG_POLL_MS = 1500;

export function setupDowsing3d(h: Dowsing3dHooks): Dowsing3d {
  const lamp = el('div', 'dowse-lantern');
  const pic = el('img', 'dowse-flame') as HTMLImageElement;
  pic.alt = '';
  pic.src = materialIconUrl(DOWSE_ITEM as MaterialId);
  lamp.appendChild(pic);
  lamp.hidden = true;
  lamp.setAttribute('aria-hidden', 'true');
  h.ui.appendChild(lamp);
  let owned = false;
  let bagAt = -Infinity;
  let askAt = -Infinity;
  let busy = false;
  let last: Dowse | null = null;
  /** The place of this visit ('mine' / 'land') and whether its line was said. */
  let place: string | null = null;
  let said = false;

  const show = (d: Dowse | null): void => {
    last = d;
    lamp.hidden = d === null || d.glow <= 0;
    if (!d) return;
    lamp.style.setProperty('--dowse', d.glow.toFixed(2));
    lamp.dataset.what = d.what ?? '';
    lamp.classList.toggle('lit', d.glow > 0);
  };

  async function ask(where: 'mine' | 'land'): Promise<void> {
    if (where === 'mine') {
      const view = await h.api.getRun();
      return show(view ? mineDowse(view.run) : null);
    }
    const probe = h.land();
    show(probe ? landDowse(probe.grid, probe.cell) : null);
  }

  return {
    tick(now: number): void {
      const where = h.inMine() ? 'mine' : h.land() ? 'land' : null;
      if (where !== place) {
        place = where;
        said = false;
        bagAt = -Infinity;
      }
      if (!where) {
        if (last) show(null);
        return;
      }
      if (now - bagAt > BAG_POLL_MS && !busy) {
        bagAt = now;
        busy = true;
        void h.api
          .getPlayer()
          .then((p) => {
            owned = hasDowsingLantern(p.materials);
          })
          .finally(() => {
            busy = false;
          });
      }
      if (!owned) {
        if (last) show(null);
        return;
      }
      if (now - askAt < DOWSE_EVERY_MS) return;
      askAt = now;
      void ask(where).then(() => {
        const line = last ? dowseLine(last) : null;
        if (line && !said) {
          said = true;
          h.toast(line);
        }
      });
    },
    reading: () => last,
  };
}
