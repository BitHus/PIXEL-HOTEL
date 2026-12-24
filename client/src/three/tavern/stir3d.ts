// STIR THE PAN (R22-KITCHEN-3, vault 'Keuken en kelder opnieuw' K3). While a dish cooks, one round spoon button floats over the nearest pan
// (in place of its timer ring): press and hold, the spoon goes round, let go in the green and the dish is ready sooner. Voluntary, once per
// batch, a miss costs nothing. The rule is shared cooking.ts stirCook through GameAPI; this file shows it: the gauge, the close look (stirPicture.ts), the arm, the spoon
// and swirl in the pot, steam, sound and a grade word in the pour gauge's style.
import * as THREE from 'three';
import { STIR_TURN_MS, STOVE_REACH_PX, stirGrade, stirTurn, type FurnitureItem, type GameAPI } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { itemColor } from '../core/itemColor.ts';
import type { Particles3d } from '../core/particles3d.ts';
import { hex, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { POT } from '../models/stations.ts';
import { createStirPicture } from './stirPicture.ts';
import { STIR_GREEN, stirDeg, stirPop, stirTarget } from './stirPlan.ts';
import type { TavernStore } from './tavernStore.ts';
import './stir3d.css';

const LEARNED_KEY = 'pb_stir_learned';
/** The mouth of the stove's pot in the model's own space. */
const MOUTH = new THREE.Vector3(...POT);
const POP_MS = 1_100;
const EDGE = 120;

export interface Stir3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  store: TavernStore;
  room: RoomView3d;
  me: OwnAvatar3d;
  particles?: Particles3d | undefined;
  storage?: SaveStorage | undefined;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** True while something else owns the screen or the hand (a panel, a pour, another place). */
  busy(): boolean;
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
  const pop = document.createElement('div');
  pop.className = 'pour3d-grade';
  pop.hidden = true;
  pop.setAttribute('role', 'status');
  const word = document.createElement('b');
  const sub = document.createElement('span');
  pop.append(word, sub);
  h.ui.append(button, pop);

  // In the pot: a wooden spoon and a pale swirl on the broth, only while stirring.
  const inPot = new THREE.Group();
  inPot.userData.dynamic = true;
  const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.5, 6).translate(0, 0.2, 0), new THREE.MeshStandardMaterial({ color: hex('tan'), roughness: 0.8 }));
  spoon.position.set(0.1, 0, 0);
  spoon.rotation.z = -0.32;
  const swirl = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.11, 18, 1, 0, 4.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex('cream'), transparent: true, opacity: 0.55, depthWrite: false }));
  swirl.position.y = 0.02;
  inPot.add(spoon, swirl);
  inPot.traverse((o) => (o.raycast = () => {}));

  const picture = createStirPicture(h.ui);
  /** A quick touch is not a stir yet: the close look opens after this. */
  const LOOK_MS = 90;

  let uid: number | null = null;
  let since: number | null = null;
  let sending = false;
  let lap = 0;
  let green = false;
  let popTimer = 0;
  const head = new THREE.Vector3();
  const pot = new THREE.Vector3();

  const potAt = (stove: number): THREE.Vector3 | null => {
    const model = h.room.model(stove);
    return model ? model.localToWorld(pot.copy(MOUTH)) : null;
  };
  const near = (stove: number): boolean => {
    const c = h.room.centreOf(stove);
    return !!c && !h.me.c.walking && Math.hypot(h.me.pos.x - c.x, h.me.pos.y - c.y) <= STOVE_REACH_PX;
  };
  const letGo = (): void => {
    since = null;
    inPot.removeFromParent();
    button.classList.remove('holding', 'green', 'over');
    button.style.setProperty('--turn', '0deg');
    if (h.me.c.gestureNow === 'stir') h.me.c.gesture(null);
    picture.wait();
  };
  const say = (grade: Parameters<typeof stirPop>[0], savedMs: number, at: { x: number; y: number }): void => {
    const p = stirPop(grade, savedMs);
    word.textContent = p.word;
    sub.textContent = p.sub;
    pop.dataset.tone = p.tone;
    pop.hidden = true;
    void pop.offsetWidth;
    pop.hidden = false;
    const half = pop.offsetWidth * 0.575 + 8;
    pop.style.left = `${Math.max(half, Math.min(at.x, innerWidth - half))}px`;
    pop.style.top = `${at.y - 6}px`;
    window.clearTimeout(popTimer);
    popTimer = window.setTimeout(() => (pop.hidden = true), POP_MS);
  };
  const release = (): void => {
    if (since === null || uid === null || sending) return;
    const held = performance.now() - since;
    const stove = uid;
    const box = button.getBoundingClientRect();
    letGo();
    sending = true;
    void h.api.stirCook(stove, held).then(async (r) => {
      if (!r) return;
      say(r.grade, r.savedMs, picture.result(r.grade) ?? { x: box.left + box.width / 2, y: box.top });
      if (r.grade !== 'good') return audio3d.sfx('click');
      audio3d.sfx('perfect');
      haptic('perfect');
      const p = potAt(stove);
      if (p) h.particles?.burst('steam', p.x, p.y + 0.1, p.z, 10);
      cue.hidden = true;
      h.storage?.set(LEARNED_KEY, '1');
      await h.store.refresh();
    }).finally(() => { sending = false; });
  };
  const press = (): void => {
    if (uid === null || since !== null || sending) return;
    const stove = uid;
    if (!near(stove)) {
      const item = h.room.items.find((i) => i.uid === stove);
      if (item) h.walkTo(item, () => {});
      return;
    }
    since = performance.now();
    lap = 0;
    green = false;
    button.classList.add('holding');
    const p = potAt(stove);
    if (p) h.me.c.face(Math.atan2(p.x - h.me.pos.x / U, p.z - h.me.pos.y / U));
    h.me.c.gesture('stir');
    h.room.model(stove)?.add(inPot);
    inPot.position.copy(MOUTH);
    audio3d.sfx('scoop');
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    press();
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', letGo);
  button.addEventListener('lostpointercapture', () => { if (since !== null) letGo(); });
  button.addEventListener('contextmenu', (e) => e.preventDefault());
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
    hide(): void {
      if (since !== null) letGo();
      picture.hide();
      uid = null;
      button.hidden = true;
      pop.hidden = true;
    },
    update(): void {
      picture.update();
      if (h.busy()) {
        picture.hide();
        if (!button.hidden || since !== null) {
          if (since !== null) letGo();
          button.hidden = true;
        }
        return;
      }
      // A held pan stays the pan; the hold ends when the avatar walks off.
      if (since !== null && h.me.c.walking) letGo();
      if (since === null) uid = stirTarget(h.store.view.cooks, Date.now(), h.store.player.seen, h.me.pos, (u) => h.room.centreOf(u), h.store.skills)?.stoveUid ?? null;
      const top = uid === null ? null : h.room.topOf(uid);
      if (!top) {
        button.hidden = true;
        return;
      }
      const s = h.toScreen(head.copy(top));
      // On a phone the stove beside you can stand just past the edge: the spoon waits at the edge then.
      button.hidden = s.x < -EDGE || s.x > innerWidth + EDGE || s.y < -EDGE || s.y > innerHeight;
      button.style.left = `${Math.max(44, Math.min(s.x, innerWidth - 96))}px`;
      button.style.top = `${Math.max(120, s.y)}px`;
      if (since === null) return;
      const held = performance.now() - since;
      const turn = stirTurn(held);
      const grade = stirGrade(held);
      const angle = (held / STIR_TURN_MS) * Math.PI * 2;
      const food = h.store.view.cooks.find((c) => c.stoveUid === uid)?.food;
      if (food && held > LOOK_MS) picture.turn(food, stirDeg(turn), grade === 'good' ? 'good' : grade === 'long' ? 'over' : 'plain');
      inPot.rotation.y = -angle;
      button.style.setProperty('--turn', `${stirDeg(turn)}deg`);
      button.style.setProperty('--spoon', `${(angle * 180) / Math.PI}deg`);
      button.classList.toggle('green', grade === 'good');
      button.classList.toggle('over', grade === 'long');
      if (grade === 'good' && !green) {
        green = true;
        haptic('window');
      }
      if (Math.floor(turn * 3) > lap) {
        lap = Math.floor(turn * 3);
        audio3d.sfx('scoop', 0.9 + lap * 0.08);
        const p = potAt(uid!);
        if (p) h.particles?.burst('steam', p.x, p.y + 0.05, p.z, 2, new THREE.Color(itemColor(h.store.view.cooks.find((c) => c.stoveUid === uid)?.food ?? 'roasted_turnip')).lerp(new THREE.Color('#fff'), 0.6).toArray() as [number, number, number]);
      }
    },
  };
}
export type Stir3d = ReturnType<typeof setupStir3d>;
