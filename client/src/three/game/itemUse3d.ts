// USABLE PIECES in 3D (parity with the 2D game/itemUse.ts, step 9g-2): a tap on a lamp, fire, music box, bard's stool, clock, mirror, pet
// basket, dartboard or dice cup uses it through GameAPI.useItem (rule: shared/src/itemUse.ts), and this file only shows the result:
// - lamps and fires fade their flame and light out or in (FurnitureItem.on, saved; also on load and after a room change),
// - music: the tune plays and notes float up; clock: a pulse ring + the time toast; mirror: a sparkle + the Avatar panel;
// - darts: a dart sticks in the board where the score says; dice: two dice tumble out of the cup; pet basket: hearts + Rename.
// Mapping (pure, tested): usableFx.ts. Hooks for main.ts: setupItemUse3d(...).tap(ray) before the place taps, .update(dt) every frame.
import * as THREE from 'three';
import { getFurnitureType, hasOnOff, hasSeats, isOn, isUsable, throwDartsAimed, type DartSwipe, type FurnitureItem, type GameAPI, type UseResult } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Sfx3d } from '../audio/audioMap3d.ts';
import { flameFactor, flames, mat, reducedMotion, type Flame } from '../kit.ts';
import { glowPartsOf, setGlowLevel, type GlowPart } from '../room/glowParts.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { pickRackLine, skullTrophyLine } from './skullTrophy.ts';
import { setupRehearsal } from './rehearsal.ts';
import { songStandMedley } from './songStand.ts';
import { dartSpot, fadeStep, feedbackOf, tuneSeconds } from './usableFx.ts';

export interface ItemUse3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  view: RoomView3d;
  panels: Panels;
  toast: Toast;
  rehearsalOwner?(): number | null;
  sfx(name: Sfx3d): void;
  /** Plays a tune of [Hz, ms] notes (audio3d.tune). */
  tune(notes: readonly (readonly [number, number])[]): void;
  /** The GameAPI answered with new items (a lamp switched): the room, build mode and the bag follow (main.ts itemsChanged). */
  itemsChanged(items: FurnitureItem[]): void;
  /** True at night (flames light up fully, like main.ts's flame loop). */
  night(): boolean;
  /** The cat was adopted (its name): the cat module shows it at once. */
  petAdopted?(name: string): void;
  /** Opens the cat's rename box (cat/cat3d.ts rename). */
  renamePet?(): void;
  /** D9: a use was shown (room/interactive3d.ts plays the piece's act on top: the clock strikes, the music box lifts its lid). */
  afterUse?(item: FurnitureItem, r: UseResult): void;
}

/** One fading lamp or fire: its model (a new model = a new entry), its flames, and how lit it is now (0..1). */
interface Lit {
  model: THREE.Group;
  fl: Flame[];
  /** Its lit glass and embers (room/glowParts.ts): they dim with the flame. */
  glow: GlowPart[];
  k: number;
  /** True while its flames are out of the shared flicker list (kit.flames) because this file drives them. */
  driven: boolean;
}

/** A short-lived effect piece: it moves itself each frame and is removed after `life` seconds. */
interface Bit {
  o: THREE.Object3D;
  age: number;
  life: number;
  step(b: Bit, dt: number): void;
}

const NOTE_GEO = new THREE.IcosahedronGeometry(0.05, 0);
const STEM_GEO = new THREE.BoxGeometry(0.015, 0.12, 0.015);
const PUFF_GEO = new THREE.IcosahedronGeometry(0.06, 0);
const SPARK_GEO = new THREE.OctahedronGeometry(0.04, 0);
const DIE_GEO = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const PIP_GEO = new THREE.BoxGeometry(0.022, 0.022, 0.01);
const RING_GEO = new THREE.TorusGeometry(0.22, 0.02, 4, 20);
const HEART_GEO = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.06);
  s.bezierCurveTo(-0.1, 0.02, -0.06, 0.09, 0, 0.04);
  s.bezierCurveTo(0.06, 0.09, 0.1, 0.02, 0, -0.06);
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 4 });
})();

/** A fading copy of a shared material (one per effect, so its opacity can fall). */
function fading(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const m = base.clone();
  m.transparent = true;
  m.depthWrite = false;
  return m;
}

export function setupItemUse3d(h: ItemUse3dHooks) {
  const { api, view } = h;
  const lit = new Map<number, Lit>();
  /** The on state a use just returned, until the view's items catch up. */
  const pending = new Map<number, boolean>();
  /** D9: look-only on / off of a lamp WITHOUT a saved toggle (room/interactive3d.ts 'light' / 'snuff'); nothing saved, gone with the room. */
  const lookOn = new Map<number, boolean>();
  const bits: Bit[] = [];
  let busy = false;
  let medleyUntil = 0;

  const add = (o: THREE.Object3D, life: number, step: Bit['step']): void => {
    h.scene.add(o);
    bits.push({ o, age: 0, life, step });
  };
  const fadeOut = (b: Bit): void => {
    const t = b.age / b.life;
    b.o.traverse((c) => {
      if (c instanceof THREE.Mesh && (c.material as THREE.Material).transparent) (c.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - t * t);
    });
  };

  /** The top centre of an item (world units), or null. */
  const topOf = (uid: number): THREE.Vector3 | null => view.topOf(uid);

  // One note per beat. The usual floating medley lasts longer than the gap between cues.
  let previousCue: THREE.Group | undefined;
  const rehearsal = setupRehearsal({
    owner: () => h.rehearsalOwner?.() ?? null, items: () => view.items,
    toast: h.toast, now: () => performance.now(), random: Math.random,
    sound: (uid, cue) => {
      h.tune(cue);
      const top = topOf(uid);
      if (!top) return;
      if (previousCue) previousCue.visible = false;
      const note = new THREE.Group();
      previousCue = note;
      note.name = 'rehearsal-note';
      const gold = fading(mat('gold', 1.4));
      const stem = new THREE.Mesh(STEM_GEO, gold);
      stem.position.set(0.04, 0.06, 0);
      note.add(new THREE.Mesh(NOTE_GEO, gold), stem);
      note.scale.setScalar(3.2);
      note.position.copy(top);
      note.position.y += 0.25;
      const still = reducedMotion();
      const room = view.room.id;
      add(note, 0.78, (b) => {
        if (view.room.id !== room) note.visible = false;
        if (!still) note.position.y = top.y + 0.25 + 0.12 * Math.sin(Math.PI * b.age / b.life);
        if (b.age >= b.life && previousCue === note) previousCue = undefined;
      });
    },
  });

  // ---------- Effects ----------
  function notes(at: THREE.Vector3, seconds: number): void {
    const count = Math.max(3, Math.round(seconds * 2.5));
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const m = fading(mat(i % 2 ? 'gold' : 'butter', 1.2));
      const head = new THREE.Mesh(NOTE_GEO, m);
      const stem = new THREE.Mesh(STEM_GEO, m);
      stem.position.set(0.04, 0.06, 0);
      g.add(head, stem);
      g.visible = false;
      const delay = (i / count) * seconds;
      const side = i % 2 ? 1 : -1;
      g.position.copy(at).add(new THREE.Vector3(side * 0.1, 0.05, 0));
      const y0 = g.position.y;
      const x0 = g.position.x;
      add(g, delay + 1.4, (b) => {
        const t = b.age - delay;
        if (t < 0) return;
        b.o.visible = true;
        b.o.position.y = y0 + t * 0.55;
        b.o.position.x = x0 + Math.sin(t * 4 + i) * 0.08 + side * t * 0.1;
        b.o.rotation.z = Math.sin(t * 5) * 0.3;
        const k = t / 1.4;
        (head.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - k * k);
      });
    }
  }

  function puffs(at: THREE.Vector3): void {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(PUFF_GEO, fading(mat('silver')));
      m.position.copy(at).add(new THREE.Vector3((i - 1.5) * 0.04, 0.05 + i * 0.03, 0));
      const y0 = m.position.y;
      add(m, 1.1 + i * 0.15, (b) => {
        b.o.position.y = y0 + b.age * 0.45;
        b.o.scale.setScalar(1 + b.age * 1.6);
        fadeOut(b);
      });
    }
  }

  function sparks(at: THREE.Vector3, color: 'gold' | 'butter' | 'sky' | 'white', n = 7): void {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(SPARK_GEO, fading(mat(color, 1.8)));
      const a = (i / n) * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * 0.7, 0.9 + (i % 3) * 0.25, Math.sin(a) * 0.7);
      m.position.copy(at);
      add(m, 0.6, (b, dt) => {
        b.o.position.addScaledVector(v, dt);
        v.y -= dt * 2.4;
        b.o.rotation.y += dt * 8;
        fadeOut(b);
      });
    }
  }

  function ring(at: THREE.Vector3): void {
    const m = new THREE.Mesh(RING_GEO, fading(mat('butter', 1.4)));
    m.position.copy(at);
    add(m, 0.7, (b) => {
      b.o.scale.setScalar(1 + b.age * 2.2);
      fadeOut(b);
    });
  }

  function hearts(at: THREE.Vector3): void {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(HEART_GEO, fading(mat('rose', 1.2)));
      m.visible = false;
      const delay = i * 0.25;
      const x0 = at.x + (i - 1) * 0.14;
      add(m, delay + 1.3, (b) => {
        const t = b.age - delay;
        if (t < 0) return;
        b.o.visible = true;
        b.o.position.set(x0 + Math.sin(t * 5 + i) * 0.04, at.y + 0.15 + t * 0.5, at.z);
        b.o.scale.setScalar(Math.min(1, t * 6));
        (m.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - (t / 1.3) ** 2);
      });
    }
  }

  /** A dart flies in from the front and sticks; it stays a moment, then fades. */
  function dart(uid: number, score: number): void {
    const model = view.model(uid);
    if (!model) return;
    const box = new THREE.Box3().setFromObject(model);
    const c = box.getCenter(new THREE.Vector3());
    const off = dartSpot(score, (score * 0.137 + 0.21) % 1);
    const hit = new THREE.Vector3(c.x + off.x, c.y + off.y, box.max.z);
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), fading(mat('walnut')));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.08;
    const flight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.01), fading(mat('crimson')));
    flight.position.z = 0.16;
    g.add(shaft, flight);
    const from = hit.clone().add(new THREE.Vector3(0, 0.25, 1.6));
    g.position.copy(from);
    add(g, 2.2, (b) => {
      const t = Math.min(1, b.age / 0.18);
      b.o.position.lerpVectors(from, hit, t);
      if (t >= 1 && b.age < 0.3) b.o.rotation.x = Math.sin((b.age - 0.18) * 60) * 0.05; // a little wobble on impact
      if (b.age > 1.6) fadeOut({ ...b, age: b.age - 1.6, life: 0.6 });
    });
  }

  /** Two dice hop out of the cup, tumble and settle showing their faces' pips on top. */
  function dice(uid: number, faces: readonly [number, number]): void {
    const top = topOf(uid);
    if (!top) return;
    faces.forEach((n, i) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(DIE_GEO, fading(mat('cream'))));
      const pip = fading(mat('ink'));
      const spots: Record<number, [number, number][]> = {
        1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
        5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
      };
      for (const [x, z] of spots[n] ?? []) {
        const p = new THREE.Mesh(PIP_GEO, pip);
        p.rotation.x = Math.PI / 2;
        p.position.set(x * 0.025, 0.046, z * 0.025);
        g.add(p);
      }
      const side = i ? 1 : -1;
      const start = top.clone().add(new THREE.Vector3(0, 0.05, 0));
      // The cup is about 0.2 high: the dice land on the surface it stands on, beside it.
      const end = top.clone().add(new THREE.Vector3(side * 0.18, 0, 0.16));
      end.y = Math.max(0.045, top.y - 0.2 + 0.045);
      g.position.copy(start);
      add(g, 2.4, (b) => {
        const t = Math.min(1, b.age / 0.55);
        b.o.position.lerpVectors(start, end, t);
        b.o.position.y += Math.sin(t * Math.PI) * 0.3;
        const spin = (1 - t) * 9;
        b.o.rotation.set(spin * side, spin * 0.6, spin * 0.4);
        if (b.age > 1.8) fadeOut({ ...b, age: b.age - 1.8, life: 0.6 });
      });
    });
  }

  function show(item: FurnitureItem, r: UseResult): void {
    if (r.kind === 'music' && rehearsal.play(item, r.notes)) {
      h.afterUse?.(item, r);
      return;
    }
    const f = feedbackOf(r);
    if (f.sfx) h.sfx(f.sfx);
    const top = topOf(item.uid);
    switch (f.fx) {
      case 'lightOn':
      case 'lightOff':
        pending.set(item.uid, f.fx === 'lightOn');
        if (top) (f.fx === 'lightOn' ? sparks(top.clone().setY(top.y - 0.1), 'gold', 5) : puffs(top.clone().setY(top.y - 0.15)));
        break;
      case 'notes':
        if (r.kind === 'music') {
          h.tune(r.notes);
          if (top) notes(top, tuneSeconds(r.notes));
        }
        break;
      case 'ring':
        if (top) ring(top.clone().setY(top.y - 0.35));
        break;
      case 'sparkle':
        if (top) sparks(top.clone().setY(top.y - 0.4), 'sky', 6);
        break;
      case 'dart':
        if (r.kind === 'darts') dart(item.uid, r.score);
        break;
      case 'dice':
        if (r.kind === 'dice') dice(item.uid, r.dice);
        break;
      case 'hearts':
        if (top) hearts(top);
        if (r.kind === 'pet' && r.adopted) h.petAdopted?.(r.name);
        break;
    }
    if (f.rename && h.renamePet) h.toast(r.text, { label: 'Rename', run: () => h.renamePet?.() });
    else h.toast(r.text);
    if (f.panel) h.panels.show(f.panel);
    h.afterUse?.(item, r);
  }

  /** A tap ray in play mode: true when it hit a usable piece (the use is under way). Seats keep their sit tap. */
  function tap(ray: THREE.Raycaster): boolean {
    const item = view.pick(ray);
    if (!item) return false;
    if (item.typeId === 'skull_trophy' || item.typeId === 'pick_rack') {
      if (busy) return true;
      busy = true;
      const room = view.room.id;
      void api.getPlayer().then(player => {
        if (view.room.id !== room || !view.items.some(i => i.uid === item.uid)) return;
        h.toast(item.typeId === 'pick_rack' ? pickRackLine(player.mineVisits) : skullTrophyLine(player.seen));
        const top = topOf(item.uid);
        if (top && !reducedMotion()) sparks(top, 'gold', 5);
      }).catch(() => {
        if (view.room.id === room) h.toast('Could not read your record. Try again.');
      }).finally(() => { busy = false; });
      return true;
    }
    if (item.typeId === 'song_stand') {
      if (rehearsal.stop()) return true;
      const now = performance.now();
      if (now < medleyUntil) return true;
      const medley = songStandMedley(view.items, view.room.id);
      if (!medley.notes.length) h.toast(medley.text);
      if (medley.notes.length) {
        const seconds = tuneSeconds(medley.notes);
        medleyUntil = now + seconds * 1000;
        if (!rehearsal.offer(item, medleyUntil)) h.toast(medley.text);
        h.tune(medley.notes);
        const top = topOf(item.uid);
        if (top && !reducedMotion()) notes(top, seconds);
      }
      return true;
    }
    const type = getFurnitureType(item.typeId);
    // MI-1 NEW LOOK (no rule, no state): a tap on the washstand gives a little splash of water over the basin.
    if (item.typeId === 'washstand') {
      const top = topOf(item.uid);
      if (top) sparks(top.clone().setY(top.y - 0.25), 'sky', 8);
      h.sfx('pourWater');
      return true;
    }
    if (!isUsable(type) || hasSeats(type)) return false;
    use(item);
    return true;
  }

  /** The use of one piece through GameAPI (one at a time). */
  function use(item: FurnitureItem): void {
    if (busy) return;
    busy = true;
    void api
      .useItem(item.uid)
      .then(async (r) => {
        if (!r) return;
        show(item, r);
        if (r.kind === 'toggle' || r.kind === 'fire') h.itemsChanged(await api.getItems());
      })
      .finally(() => {
        busy = false;
      });
  }

  /** DARTS 2.0: a swipe throw. The result is a pastime (no state), so the client rolls it with its own rng (shared throwDartsAimed). */
  function throwAimed(item: FurnitureItem, swipe: DartSwipe): void {
    const r = throwDartsAimed(swipe.aim, swipe.power, Math.random);
    show(item, { kind: 'darts', score: r.score, text: r.text });
  }

  /** Keeps every lamp and fire of the room at its on/off state (fading), and moves the effects. Call every frame. */
  function update(dt: number, t: number): void {
    const seen = new Set<number>();
    for (const item of view.items) {
      const type = getFurnitureType(item.typeId);
      if (!hasOnOff(type) && !lookOn.has(item.uid)) continue;
      const model = view.model(item.uid);
      if (!model) continue;
      seen.add(item.uid);
      const wanted = pending.get(item.uid);
      if (wanted !== undefined && wanted === isOn(item)) pending.delete(item.uid);
      const on = lookOn.get(item.uid) ?? wanted ?? isOn(item);
      let l = lit.get(item.uid);
      if (!l || l.model !== model) {
        // A new model (first sight, a room change, a move): it starts at its state, no fade.
        l = { model, fl: flames.filter((f) => f.mesh.parent === model), glow: glowPartsOf(model), k: on ? 1 : 0, driven: false };
        lit.set(item.uid, l);
      }
      l.k = fadeStep(l.k, on ? 1 : 0, dt);
      drive(l, t);
    }
    for (const [uid, l] of lit) {
      if (seen.has(uid)) continue;
      // Gone from the room: its flames go back to the flicker list only while the model is still shown.
      if (l.model.parent) release(l);
      lit.delete(uid);
      lookOn.delete(uid);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]!;
      b.age += dt;
      b.step(b, dt);
      if (b.age < b.life) continue;
      h.scene.remove(b.o);
      b.o.traverse((c) => {
        if (c instanceof THREE.Mesh && (c.material as THREE.Material).transparent) (c.material as THREE.Material).dispose();
      });
      bits.splice(i, 1);
    }
  }

  /** While not fully lit, this file drives the flames (out of the shared flicker list; never merged into the room batch). */
  function drive(l: Lit, t: number): void {
    if (l.k >= 1) return release(l);
    if (!l.driven) {
      for (const f of l.fl) {
        const i = flames.indexOf(f);
        if (i >= 0) flames.splice(i, 1);
        f.mesh.userData.dynamic = true; // mergeStatic skips it while it is out of kit.flames
      }
      l.driven = true;
    }
    setGlowLevel(l.glow, l.k);
    const night = h.night() ? 1 : 0.35;
    for (const f of l.fl) {
      const flick = flameFactor(f.phase, t, reducedMotion());
      f.mesh.visible = l.k > 0.02;
      f.mesh.scale.set(l.k, l.k * flick * 1.08, l.k);
      if (f.light) f.light.intensity = f.base * flick * night * l.k;
    }
  }

  function release(l: Lit): void {
    if (!l.driven) return;
    for (const f of l.fl) {
      f.mesh.visible = true;
      f.mesh.scale.set(1, 1, 1);
      if (!flames.includes(f)) flames.push(f);
    }
    setGlowLevel(l.glow, 1);
    l.driven = false;
  }

  /** D9: flips a lamp's look-only light (no GameAPI, nothing saved); returns the new state. */
  function toggleLook(uid: number): boolean {
    const on = !(lookOn.get(uid) ?? true);
    lookOn.set(uid, on);
    return on;
  }

  return { tap, use, throwAimed, update, toggleLook, rehearsalTick: rehearsal.tick };
}

export type ItemUse3d = ReturnType<typeof setupItemUse3d>;
