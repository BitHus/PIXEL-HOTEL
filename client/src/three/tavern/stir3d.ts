// STIR THE PAN (R22-KITCHEN-3, vault 'Keuken en kelder opnieuw' K3). While a dish cooks, one round spoon button floats over the nearest pan
// (in place of its timer ring): press and hold, the spoon goes round, let go in the green and the dish is ready sooner. Voluntary, once per
// batch, a miss costs nothing. EVERY PAN (owner 27 Dec): stand beside it and the view goes there by itself, once per batch; the spoon stays for later.
// From level 40 Skip leaves that batch alone (its normal time). The rule is shared cooking.ts stirCook through GameAPI; this file shows it.
// OVER YOUR OWN SHOULDER (owner 27 Dec, sheet poppetje-aan-het-werk.png, panel 1): the press on the spoon stirs at once, as before, while the view glides
// behind your doll to the pan (panScene3d.ts); its spoon is the pointer. After a miss, or after a walk to the range, the view stays with the same low panel as
// the pouring (closePanel.ts): Hold, a way back, and the dish. A press anywhere on the picture stirs too. A good stir, a walk or a panel ends it.
import * as THREE from 'three';
import { canSkipGames, cookYield, getMaterialType, STOVE_REACH_PX, stirGrade, stirOpen, stirTurn, type Cook, type FurnitureItem, type GameAPI, type StirGrade } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { buildSlot } from '../../ui/slot.ts';
import { createClosePanel, createGradePop, POP_MS } from './closePanel.ts';
import { PanScene3d } from './panScene3d.ts';
import { STIR_CUE, STIR_GREEN, stirDeg, stirPhase, stirPop, stirTarget, type StirPhase } from './stirPlan.ts';
import { ScoutCache, WallScout } from './panWall3d.ts';
import type { TavernStore } from './tavernStore.ts';
import './stir3d.css';

const LEARNED_KEY = 'pb_stir_learned';
/** The view goes to a pan by itself once you stood still beside it this long (ms). */
const OFFER_MS = 450;
const EDGE = 120;
const [AT, FRONT] = [new THREE.Vector3(), new THREE.Vector3()];

export interface Stir3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  ui: HTMLElement;
  store: TavernStore;
  room: RoomView3d;
  me: OwnAvatar3d;
  storage?: SaveStorage | undefined;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** True while something else owns the screen or the hand (a panel, a pour, another place). */
  busy(): boolean;
  /** True while you have nothing else in hand (no tray, no bag or menu open, not building): the view may go to the pan by itself. */
  calm(): boolean;
  walkTo(stove: FurnitureItem, arrived: () => void): void;
}

export function setupStir3d(h: Stir3dHooks) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stir3d';
  button.hidden = true;
  button.setAttribute('aria-label', 'Hold to stir the pan');
  button.style.setProperty('--g0', `${STIR_GREEN[0]}deg`);
  button.style.setProperty('--g1', `${STIR_GREEN[1]}deg`);
  button.innerHTML = '<span class="stir3d-ring"></span><span class="stir3d-pot"><i></i></span><span class="stir3d-cue">Hold to stir</span>';
  const cue = button.querySelector<HTMLElement>('.stir3d-cue')!;
  cue.hidden = h.storage?.get(LEARNED_KEY) === '1';
  h.ui.append(button);
  const pop = createGradePop(h.ui);

  const scene = new PanScene3d(h.scene);
  const panel = createClosePanel(h.ui, { word: 'Hold', label: 'Hold to stir the pan', press: () => press(), release: () => release(), lost: () => letGo(), leave: () => (look = null), skip: () => skip() });
  panel.box.classList.add('stir3d-look');
  // A press anywhere on the picture stirs; it lies under the HUD, so the player, the gems and the Menu keep their taps.
  const field = document.createElement('div');
  field.className = 'stir3d-field';
  field.hidden = true;
  h.ui.prepend(field);

  let uid: number | null = null;
  let since: number | null = null;
  let sending = false;
  let lap = 0;
  let green = false;
  const head = new THREE.Vector3();
  /** The range you look at close by, the batch on it (it stays for the result), and until when the result has the picture. */
  let look: number | null = null;
  let cook: Cook | null = null;
  let result: StirGrade | null = null;
  let until = 0;
  let phase: StirPhase = 'idle';
  let ourArm = false;
  let slotKey = '';
  /** The look at the wall behind the range the spoon hangs over. */
  const scouts = new ScoutCache();
  const scoutAt = (stove: number): WallScout | null => {
    const model = h.room.model(stove);
    if (!model) return null;
    return scouts.at(stove, h.room.items, () => {
      h.room.group.updateMatrixWorld(true); // a piece hung just now has not been drawn yet
      return new WallScout(h.room.group, model.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0, 0, 1).transformDirection(model.matrixWorld));
    });
  };

  /** One batch: a good stir ends its game, so its time tells it apart. */
  const keyOf = (c: Cook): string => `${c.stoveUid}:${c.readyAt}`;
  /** The batch the view went to by itself (per stove), and the ones you skipped. */
  const offered = new Map<number, string>();
  const skipped = new Map<number, string>();
  let calmSince = 0;
  const pans = (): Cook[] => h.store.view.cooks.filter((c) => skipped.get(c.stoveUid) !== keyOf(c));
  const skip = (): void => {
    if (cook) skipped.set(cook.stoveUid, keyOf(cook));
    letGo();
    look = null;
    audio3d.sfx('click');
  };
  const offer = (now: number): void => {
    if (look !== null || since !== null || sending || scene.on || h.me.c.walking || !h.calm()) return void (calmSince = now);
    if (now - calmSince < OFFER_MS) return;
    const c = stirTarget(pans().filter((x) => offered.get(x.stoveUid) !== keyOf(x)), Date.now(), h.store.player.seen, h.me.pos, (u) => h.room.centreOf(u), h.store.skills);
    if (!c || !near(c.stoveUid)) return;
    offered.set(c.stoveUid, keyOf(c));
    lookAt(c.stoveUid);
  };
  const openNow = (stove: number): Cook | null => h.store.view.cooks.find((c) => c.stoveUid === stove && stirOpen(c, Date.now(), h.store.skills)) ?? null;
  /** The view goes to the pan. */
  const lookAt = (stove: number): void => {
    uid = stove; // walked here: the pan on screen is this stove, not whichever is nearest now
    const model = h.room.model(stove);
    const batch = openNow(stove);
    if (!model || !batch) return;
    cook = batch;
    if (look === null && !scene.on) scene.place(model.getWorldPosition(AT), FRONT.set(0, 0, 1).transformDirection(model.matrixWorld), h.me.c.root.position, scoutAt(stove)?.depth() ?? null);
    look = stove;
    result = null;
  };
  const near = (stove: number): boolean => {
    const c = h.room.centreOf(stove);
    return !!c && !h.me.c.walking && Math.hypot(h.me.pos.x - c.x, h.me.pos.y - c.y) <= STOVE_REACH_PX;
  };
  const letGo = (): void => {
    since = null;
    button.classList.remove('holding');
  };
  const release = (): void => {
    if (since === null || uid === null || sending) return;
    const held = performance.now() - since;
    const stove = uid;
    letGo();
    result = stirGrade(held);
    until = performance.now() + POP_MS;
    sending = true;
    void h.api.stirCook(stove, held).then(async (r) => {
      if (!r) return;
      const at = h.toScreen(scene.rim(head));
      pop.say(stirPop(r.grade, r.savedMs), { x: at.x, y: Math.max(150, at.y) });
      if (r.grade !== 'good') return audio3d.sfx('click');
      audio3d.sfx('perfect');
      haptic('perfect');
      cue.hidden = true;
      h.storage?.set(LEARNED_KEY, '1');
      await h.store.refresh();
    }).finally(() => { sending = false; });
  };
  const press = (): void => {
    const stove = look ?? uid;
    if (stove === null || since !== null || sending) return;
    if (!near(stove)) {
      const item = h.room.items.find((i) => i.uid === stove);
      if (item) h.walkTo(item, () => { if (!h.busy()) lookAt(stove); });
      return;
    }
    if (!openNow(stove)) return;
    uid = stove;
    lookAt(stove);
    pop.hide();
    since = performance.now();
    lap = 0;
    green = false;
    button.classList.add('holding');
    audio3d.sfx('scoop');
  };
  for (const el of [button, field] as HTMLElement[]) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      press();
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', letGo);
    el.addEventListener('lostpointercapture', () => { if (since !== null) letGo(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // While the view is close the space bar is the hand on the spoon; Escape goes back.
  addEventListener('keydown', (e) => {
    if (look === null || (e.key !== ' ' && e.key !== 'Escape')) return;
    // The Menu lies over it, or you type: not ours.
    if (panel.panel.offsetWidth === 0 || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { letGo(); look = null; } else if (!e.repeat) press();
  }, true);
  addEventListener('keyup', (e) => {
    if (e.key !== ' ' || since === null) return;
    e.stopImmediatePropagation();
    release();
  }, true);
  button.addEventListener('keydown', (e) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
    e.preventDefault();
    e.stopPropagation();
    press();
  });
  button.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') release();
  });
  addEventListener('blur', () => { if (since !== null) letGo(); });

  return {
    /** The stove whose timer ring gives way to the spoon now (null = none). */
    get uid(): number | null {
      return button.hidden ? null : uid;
    },
    /** The close look: its lens and its set (the frame loop draws with it while it is on). */
    scene,
    /** The view is, or goes, to the pan. */
    get close(): boolean {
      return look !== null;
    },
    /** The range whose own pot gives way to the wide pan. */
    get panOn(): number | null {
      return scene.on ? uid : null;
    },
    hide(): void {
      if (since !== null) letGo();
      look = uid = null;
      panel.show(false);
      field.hidden = button.hidden = true;
      pop.hide();
    },
    update(dt: number): void {
      const now = performance.now();
      // The hold and the look end when a panel opens or the avatar walks off.
      if (h.busy() || h.me.c.walking) {
        if (since !== null) letGo();
        look = null;
      }
      if (h.busy()) calmSince = now;
      else offer(now);
      if (look !== null) {
        const batch = openNow(look);
        if (batch) cook = batch;
        // A good stir (or a dish that is nearly done) has nothing left to stir: the room comes back after the word.
        else if (since === null && !sending && now > until) look = null;
      }
      const held = since === null ? null : now - since;
      const grade = held === null ? null : stirGrade(held);
      phase = stirPhase(grade);
      if (now > until) result = null;
      scene.update(dt, { open: look !== null, food: cook?.food ?? null, dial: held === null ? null : stirDeg(stirTurn(held)), phase, result });
      cookPose();
      panel.show(look !== null);
      field.hidden = look === null;
      if (look !== null) drawPanel(now);
      if (h.busy()) {
        button.hidden = true;
        return;
      }
      if (since === null && !scene.on) uid = stirTarget(pans(), Date.now(), h.store.player.seen, h.me.pos, (u) => h.room.centreOf(u), h.store.skills)?.stoveUid ?? null;
      if (uid !== null && since === null && !scene.on) scoutAt(uid)?.step();
      const top = uid === null || (look !== null && since === null) ? null : h.room.topOf(uid);
      if (!top) {
        button.hidden = true;
        return;
      }
      // The button under a holding finger stays where it is (out of sight, stir3d.css): the view moves, the finger does not.
      if (since === null) {
        const s = h.toScreen(head.copy(top));
        // On a phone the stove beside you can stand just past the edge: the spoon waits at the edge then.
        button.hidden = scene.on || s.x < -EDGE || s.x > innerWidth + EDGE || s.y < -EDGE || s.y > innerHeight;
        button.style.left = `${Math.max(44, Math.min(s.x, innerWidth - 96))}px`;
        button.style.setProperty('--stir-y', `${Math.max(120, s.y)}px`);
        return;
      }
      if (grade === 'good' && !green) {
        green = true;
        haptic('window');
      }
      const turn = stirTurn(held!);
      if (Math.floor(turn * 3) > lap) {
        lap = Math.floor(turn * 3);
        audio3d.sfx('scoop', 0.9 + lap * 0.08);
      }
    },
  };

  /** The doll stands on its step behind the pan: the hand at our side (the doll's L bone) on the spoon, the other at the cloth. After its own update of this frame. */
  function cookPose(): void {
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
    c.reachTo('L', scene.fist(AT), 1, Infinity, ...scene.arms('spoon'));
    c.reachTo('R', scene.ear(AT), 1, Infinity, ...scene.arms('cloth'));
    c.root.updateMatrixWorld(true);
    scene.grab(c.socket('palmL').getWorldPosition(AT));
    h.me.trayGroup.position.lerp(c.root.worldToLocal(scene.tray(AT)), scene.there);
  }
  function drawPanel(now: number): void {
    panel.box.dataset.phase = phase;
    if (panel.cue.textContent !== STIR_CUE[phase]) panel.cue.textContent = STIR_CUE[phase];
    // One text at a time: the grade word speaks while the result shows.
    panel.cue.classList.toggle('off', since === null && now < until);
    panel.hold.classList.toggle('down', since !== null);
    panel.back.classList.toggle('off', since !== null);
    panel.canSkip(canSkipGames(h.store.player) && since === null && now > until);
    const key = cook ? `${cook.food}:${cookYield(cook)}` : '';
    if (cook && key !== slotKey) {
      slotKey = key;
      const name = getMaterialType(cook.food).name;
      panel.slot.replaceChildren(buildSlot({ icon: materialIconUrl(cook.food), count: cookYield(cook), alwaysCount: true, label: `${cookYield(cook)} ${name} in the pan` }));
    }
  }
}
export type Stir3d = ReturnType<typeof setupStir3d>;
