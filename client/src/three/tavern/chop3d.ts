// THE CHOPPING GAME (owner 27 Dec: "add a short chopping game at the cutting board", vault 'Level-beloningen' B3). You choose a dish and press Cook: the doll goes to
// the prep table, the view glides behind it (chopScene3d.ts) and four taps cut what goes into the pan. A tap while the cleaver hangs over the green is a neat
// cut; three of four and the dish is ready sooner. A miss still cuts and costs nothing. The rule: shared/src/chopping.ts, told to GameAPI.startCook.
// Back, or walking off, before the last cut: nothing is cooked and nothing was used. From level 40 Skip puts it on the stove at once, on its normal time.
import * as THREE from 'three';
import { canSkipGames, CHOP_CUTS, CHOP_SAVES, chopGrade, chopItem, chopNeat, chopOffset, chopTableIn, cookMs, FOOD_TYPES, getFoodType, getMaterialType, type FoodId, type FurnitureItem, type MaterialId } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { buildSlot } from '../../ui/slot.ts';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { ChopScene3d } from './chopScene3d.ts';
import { CHOP_MS, LINGER_MS } from './chopShot.ts';
import { createClosePanel, createGradePop } from './closePanel.ts';
import { ScoutCache, WallScout } from './panWall3d.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Chop3dHooks {
  scene: THREE.Scene;
  ui: HTMLElement;
  store: TavernStore;
  room: RoomView3d;
  me: OwnAvatar3d;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** True while something else owns the screen or the hand (a panel, a pour, another place). */
  busy(): boolean;
  /** Walks the doll to the front of the table; false = there is no way. */
  walkTo(table: FurnitureItem, arrived: () => void): Promise<boolean>;
}
interface Job {
  table: number;
  food: FoodId;
  item: MaterialId;
  cutting: boolean;
  /** The route the doll takes to the table: another one means you went elsewhere. */
  route: unknown;
  /** The doll set off on `route`. */
  going: boolean;
  /** How long each sweep had run at its tap (ms). */
  cuts: number[];
  /** When the sweep over the next cut begins. */
  sweep: number;
  /** The last tap. */
  tapped: number;
  end(cuts: readonly number[] | null): void;
}
const AT = new THREE.Vector3();

export function setupChop3d(h: Chop3dHooks) {
  const scene = new ChopScene3d(h.scene);
  const pop = createGradePop(h.ui);
  const panel = createClosePanel(h.ui, {
    word: 'Chop', label: 'Chop', press: () => press(), release: () => {}, lost: () => {},
    leave: () => finish(null),
    skip: () => { audio3d.sfx('click'); finish([]); },
  });
  panel.box.classList.add('chop3d-look', 'stir3d-look');
  panel.cue.textContent = 'Tap in the green';
  // A press anywhere on the picture chops; it lies under the HUD (stir3d.css).
  const field = document.createElement('div');
  field.className = 'stir3d-field';
  field.hidden = true;
  h.ui.prepend(field);

  const tableFor = (stove: number, food: FoodId): FurnitureItem | null =>
    chopItem(food) && FOOD_TYPES.some((f) => h.store.player.seen[f.id]) ? chopTableIn(h.room.items, h.store.view.works, stove) : null;

  let job: Job | null = null;
  /** The last job, for the picture while the view glides back. */
  let shown: Job | null = null;
  /** ms of the sweep as it was last drawn: a tap is judged by what you saw. */
  let drawn = 0;
  let ourArm = false;
  const scouts = new ScoutCache();
  let scout: WallScout | null = null;

  const finish = (cuts: readonly number[] | null): void => {
    const j = job;
    job = null;
    j?.end(cuts);
  };
  const press = (): void => {
    const now = performance.now();
    if (!job?.cutting || !scene.full || job.cuts.length >= CHOP_CUTS || now < job.sweep) return;
    job.cuts.push(drawn);
    job.tapped = now;
    job.sweep = now + CHOP_MS.up;
    const neat = chopNeat(drawn);
    drawn = 0;
    audio3d.act('knife', neat ? 1.2 : 0.85);
    haptic(neat ? 'window' : 'tap');
    panel.hold.classList.add('down');
    window.setTimeout(() => panel.hold.classList.remove('down'), 110);
    if (job.cuts.length < CHOP_CUTS) return;
    const good = chopGrade(job.cuts) === 'neat';
    const s = Math.round((cookMs(getFoodType(job.food), h.store.skills) * CHOP_SAVES) / 1000);
    const at = h.toScreen(scene.over(AT));
    pop.say(good ? { word: 'Neat work!', sub: `Ready ${s} s sooner`, tone: 'perfect' } : { word: 'All cut', sub: 'Into the pan', tone: 'plain' }, { x: at.x, y: Math.max(150, at.y) });
    if (!good) return;
    audio3d.sfx('perfect');
    haptic('perfect');
  };
  field.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    press();
  });
  field.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (!job?.cutting || (e.key !== ' ' && e.key !== 'Escape')) return;
    if (panel.panel.offsetWidth === 0 || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === ' ') press();
    else if (job.cuts.length < CHOP_CUTS) finish(null);
  }, true);

  const arrived = (j: Job): void => {
    const model = h.room.model(j.table);
    if (job !== j) return;
    if (!model || h.busy()) return finish(null);
    h.room.group.updateMatrixWorld(true);
    const front = new THREE.Vector3(0, 0, 1).transformDirection(model.matrixWorld);
    scout = scouts.at(j.table, h.room.items, () => new WallScout(h.room.group, model.getWorldPosition(new THREE.Vector3()), front.clone()));
    // The look at the wall is spread over a few frames (update), then the view goes.
    j.cutting = true;
    j.sweep = Infinity;
    shown = j;
  };

  return {
    scene,
    /** The view is, or goes, to the board; also while the doll walks there. */
    get close(): boolean {
      return job !== null;
    },
    /** The prep table whose own cabbage and knife give way. */
    get tableOn(): number | null {
      return scene.on ? (shown?.table ?? null) : null;
    },
    /** Is there something to cut for this dish, and a free prep table? Not for your very first dish: that one belongs to the guide. */
    wants: (stove: number, food: FoodId): boolean => tableFor(stove, food) !== null,
    /** Cuts what goes into this dish. The taps, [] = put it on as it is, null = you went away. */
    async play(stove: number, food: FoodId): Promise<readonly number[] | null> {
      const item = chopItem(food);
      const table = tableFor(stove, food);
      if (!item || !table) return [];
      finish(null);
      return new Promise((end) => {
        const j: Job = { table: table.uid, food, item, cutting: false, route: null, going: false, cuts: [], sweep: Infinity, tapped: -Infinity, end };
        job = j;
        const was = h.me.c.route;
        j.route = was;
        void h.walkTo(table, () => arrived(j)).then((ok) => {
          if (job !== j) return;
          if (!ok) finish([]);
          else {
            j.route = h.me.c.route;
            j.going = true;
          }
        });
      });
    },
    get now(): { off: number; ready: boolean } | null {
      return job?.cutting ? { off: chopOffset(drawn), ready: drawn > 0 } : null;
    },
    hide(): void {
      finish(null);
      panel.show(false);
      field.hidden = true;
      pop.hide();
    },
    update(dt: number): void {
      const now = performance.now();
      // You walked somewhere else, or the walk was cut off (the stick into a wall, a seat): stopping replaces the route, arriving does not.
      if (job && !job.cutting && job.route !== h.me.c.route && (job.going || h.me.c.walking)) finish(null);
      if (job?.cutting) {
        if (h.busy() || h.me.c.walking) finish(job.cuts.length >= CHOP_CUTS ? job.cuts : null);
        else if (job.cuts.length >= CHOP_CUTS && now - job.tapped > LINGER_MS) finish(job.cuts);
      }
      let open = job?.cutting === true;
      if (open && !scene.on) {
        const model = h.room.model(job!.table);
        let knows = false;
        for (let i = 0; i < 4 && !knows; i++) knows = scout?.step() ?? true;
        if (!knows || !model) open = false;
        else scene.place(model.getWorldPosition(AT), new THREE.Vector3(0, 0, 1).transformDirection(model.matrixWorld), scout?.depth() ?? null);
      }
      if (open && scene.full && job!.sweep === Infinity) job!.sweep = now + 120;
      const j = shown;
      const done = (j?.cuts.length ?? 0) >= CHOP_CUTS;
      drawn = j && !done && now >= j.sweep ? now - j.sweep : 0;
      scene.update(dt, { open, item: j?.item ?? null, cuts: j?.cuts.map(chopOffset) ?? [], off: chopOffset(drawn), since: j ? now - j.tapped : Infinity, done });
      pose();
      panel.show(open);
      field.hidden = !open;
      if (!open || !job) return;
      panel.canSkip(canSkipGames(h.store.player) && !done);
      panel.back.classList.toggle('off', done);
      panel.cue.classList.toggle('off', done);
      if (panel.slot.dataset.item !== job.item) {
        panel.slot.dataset.item = job.item;
        panel.slot.replaceChildren(buildSlot({ icon: materialIconUrl(job.item), count: 1, label: getMaterialType(job.item).name }));
      }
    },
  };

  /** The doll on its step: the hand at our side on the cleaver, the other on the food. After its own update of this frame. */
  function pose(): void {
    const c = h.me.c;
    if (!scene.on || c.walking || (c.gestureNow !== null && c.gestureNow !== 'stir')) {
      if (ourArm && c.gestureNow === 'stir') c.gesture(null);
      ourArm = false;
      return;
    }
    if (c.gestureNow === null) {
      c.gesture('stir');
      ourArm = true;
    }
    c.face(scene.look());
    c.root.position.lerp(scene.cook(AT), scene.there);
    c.root.updateMatrixWorld(true);
    c.reachTo('L', scene.fist(AT), 1, Infinity, ...scene.arms('knife'));
    c.reachTo('R', scene.hold(AT), 1, Infinity, ...scene.arms('food'));
    c.root.updateMatrixWorld(true);
    h.me.trayGroup.position.lerp(c.root.worldToLocal(scene.tray(AT)), scene.there);
  }
}
export type Chop3d = ReturnType<typeof setupChop3d>;
