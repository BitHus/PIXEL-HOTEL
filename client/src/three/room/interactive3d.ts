// D9 FURNITURE THAT DOES THINGS (IDEAS E1 / D11) + IDEAS D5 A SHORT NIGHT. Look and sound only: no GameAPI call, no gold, gems or
// items, nothing saved (a drawn curtain or a snuffed lamp resets with the room). Which piece does what is ONE data table
// (shared/data/interactiveFurniture.json, shared interactiveAct); the curves are pure (room/interactiveFx.ts, tested).
//   door     glass cabinet: a front door swings open, the dark inside shows, it swings shut;
//   curtain  window curtains: two cloth panels draw over the window; a second tap opens them;
//   light    lamp, brass wall lantern: on / off (the flame fade of game/itemUse3d.ts, look only); snuff = the wall torch, with smoke;
//   chime    wall clock, tide clock: after the clock's own answer it strikes the local hour (a call, then 1 to 12 strikes, a ring each);
//   lid      music box: the lid lifts while its tune plays; chest = vault chest (lid + gold glint); chomp = the mimic snaps its lid;
//   flare    brick oven, stone fireplace (when lit): embers and a flash; book = bookshelf: one book slides out and back.
//   squish   MI-9 plush slime: squashes flat and springs back; rattle = Rattles the plush skeleton shakes (the model's poke part).
// The overlay parts hang under the piece's model as a dynamic subtree (never merged, room/mergeStatic.ts), only while they move.
// TAP PRIORITY (misclick-proof, shared/interact.ts): the router asks this LAST of the room taps (after guests, orders, stations, seats,
// usables and the place's own taps) and only on an EXACT hit (forgiveness never aims at these pieces). Reduced motion: no swing, no sparks.
// D5: the own avatar lying down in a bed dims the screen to night for a few seconds, a soft lullaby, then a warm morning light (no time skip).
import * as THREE from 'three';
import { getFurnitureType, interactiveAct, type FurnitureItem, type InteractiveAct, type UseResult } from '@pixel-hotel/shared';
import type { Sfx3d } from '../audio/audioMap3d.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { tuneSeconds } from '../game/usableFx.ts';
import { flames, mat, matLook, reducedMotion } from '../kit.ts';
import { chimeNotes, chimeTimes, curtainStep, nightLook, nightWake, POKE_HOLD_S, pokeOpen, rattleAngle, squishScale, type PokeAct } from './interactiveFx.ts';
import type { RoomView3d } from './roomView.ts';

export interface Interactive3dHooks {
  /** Workstations: the piece works for a moment (room/stationWork3d.ts poke). */
  work?(uid: number): boolean;
  scene: THREE.Scene;
  view: RoomView3d;
  /** The HUD layer: the night tint is a full-screen div in it (pointer-events none). */
  ui: HTMLElement;
  sfx(name: Sfx3d): void;
  tune(notes: readonly (readonly [number, number])[]): void;
  /** A lamp's look-only on / off (game/itemUse3d.ts toggleLook): the new state. */
  toggleLight(uid: number): boolean;
  /** The local hour 0..23 (the clock strikes it). */
  hour(): number;
  /** The own avatar lies in a bed now. */
  lying(): boolean;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPARK = new THREE.OctahedronGeometry(0.035, 0);
const PUFF = new THREE.IcosahedronGeometry(0.06, 0);
const RING = new THREE.TorusGeometry(0.2, 0.018, 4, 18);
const LULLABY: readonly (readonly [number, number])[] = [[392, 420], [330, 420], [294, 420], [262, 900]];

/** A piece's bounds in its own model space (+z = its front), from its drawn meshes (flames and dynamic parts left out). */
function localBox(model: THREE.Object3D): THREE.Box3 {
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  const m = new THREE.Matrix4();
  const flameMeshes = new Set<THREE.Object3D>(flames.map((f) => f.mesh));
  const walk = (o: THREE.Object3D): void => {
    if (o !== model && (o.userData.dynamic || flameMeshes.has(o))) return;
    if (o instanceof THREE.Mesh) {
      const g = o.geometry as THREE.BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      part.copy(g.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      box.union(part);
    }
    for (const c of o.children) walk(c);
  };
  walk(model);
  return box;
}

function slab(color: Parameters<typeof mat>[0], sx: number, sy: number, sz: number, glow = 0): THREE.Mesh {
  const m = new THREE.Mesh(BOX, mat(color, glow));
  m.scale.set(sx, sy, sz);
  return m;
}

/** One open-and-shut act on a piece: its overlay (a dynamic child of the model) and how to pose it at openness k. */
interface Poke {
  uid: number;
  act: PokeAct;
  model: THREE.Group;
  root: THREE.Group;
  start: number;
  hold: number;
  pose(k: number): void;
  /** Fired once at the first frame that is fully open (a glint) / at the end (the mimic's snap). */
  opened?: () => void;
  done?: boolean;
}

interface Curtain {
  model: THREE.Group;
  root: THREE.Group;
  k: number;
  target: 0 | 1;
  pose(k: number): void;
}

interface Bit {
  o: THREE.Mesh;
  age: number;
  life: number;
  delay: number;
  step(b: Bit, dt: number): void;
}

export function setupInteractive3d(h: Interactive3dHooks) {
  const { view } = h;
  const pokes = new Map<number, Poke>();
  const curtains = new Map<number, Curtain>();
  /** MI-9 squish / rattle: the model's poke part (a live group with userData.poke, never merged) and its rest pose. */
  const wobbles = new Map<number, { model: THREE.Group; part: THREE.Object3D; act: 'squish' | 'rattle'; start: number; sy: number; sxz: number; rz: number }>();
  const bits: Bit[] = [];
  let lastMs = 0;
  let nowS = 0;
  const still = (): boolean => reducedMotion();
  const fewBits = (): boolean => still() || activeQuality()?.tier === 'low';

  const attach = (model: THREE.Group): THREE.Group => {
    const root = new THREE.Group();
    root.userData.dynamic = true;
    root.visible = false;
    model.add(root);
    return root;
  };

  // ---------- Short-lived bits (sparks, smoke, flash, rings), in world space ----------
  const fadingMat = (color: Parameters<typeof mat>[0], glow: number): THREE.MeshStandardMaterial => {
    const m = mat(color, glow).clone();
    m.transparent = true;
    m.depthWrite = false;
    return m;
  };
  const addBit = (geo: THREE.BufferGeometry, color: Parameters<typeof mat>[0], glow: number, at: THREE.Vector3, life: number, delay: number, step: Bit['step']): void => {
    const o = new THREE.Mesh(geo, fadingMat(color, glow));
    o.position.copy(at);
    o.visible = delay <= 0;
    h.scene.add(o);
    bits.push({ o, age: 0, life, delay, step });
  };
  const fade = (b: Bit): void => {
    (b.o.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - (b.age / b.life) ** 2);
  };
  function sparks(at: THREE.Vector3, color: 'gold' | 'orange' | 'butter', n: number, up = 0.9): void {
    if (fewBits()) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * 0.5, up + (i % 3) * 0.2, Math.sin(a) * 0.5);
      addBit(SPARK, color, 1.8, at, 0.65, 0, (b, dt) => {
        b.o.position.addScaledVector(v, dt);
        v.y -= dt * 2.2;
        b.o.rotation.y += dt * 7;
        fade(b);
      });
    }
  }
  function smoke(at: THREE.Vector3): void {
    if (fewBits()) return;
    for (let i = 0; i < 4; i++) {
      const y0 = at.y + 0.04 + i * 0.03;
      addBit(PUFF, 'silver', 0, at.clone().setY(y0), 1.1 + i * 0.15, 0, (b) => {
        b.o.position.y = y0 + b.age * 0.4;
        b.o.scale.setScalar(1 + b.age * 1.5);
        fade(b);
      });
    }
  }
  function flash(at: THREE.Vector3): void {
    if (fewBits()) return;
    addBit(PUFF, 'orange', 2.2, at, 0.45, 0, (b) => {
      b.o.scale.setScalar(1 + b.age * 6);
      fade(b);
    });
  }
  function ringAt(at: THREE.Vector3, delay: number, facing: THREE.Quaternion): void {
    if (fewBits()) return;
    addBit(RING, 'butter', 1.4, at, 0.6, delay, (b) => {
      b.o.quaternion.copy(facing);
      b.o.scale.setScalar(1 + b.age * 2);
      fade(b);
    });
  }

  /** A point on the piece in world space: fx, fy, fz = 0..1 across its local box (fz 1 = its front). */
  const pointOn = (model: THREE.Group, box: THREE.Box3, fx: number, fy: number, fz: number): THREE.Vector3 =>
    model.localToWorld(new THREE.Vector3(box.min.x + (box.max.x - box.min.x) * fx, box.min.y + (box.max.y - box.min.y) * fy, box.min.z + (box.max.z - box.min.z) * fz));

  // ---------- Open-and-shut acts ----------
  function startPoke(item: FurnitureItem, act: PokeAct, model: THREE.Group, hold: number): void {
    const had = pokes.get(item.uid);
    // A tap while it still moves changes nothing (never a restart jerk).
    if (had && had.model === model) return;
    if (had) had.model.remove(had.root);
    const box = localBox(model);
    const root = attach(model);
    const w = box.max.x - box.min.x;
    const ht = box.max.y - box.min.y;
    const d = box.max.z - box.min.z;
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    let pose: (k: number) => void;
    let opened: (() => void) | undefined;
    if (act === 'door') {
      const dw = w * 0.78;
      const dh = ht * 0.72;
      const cy = box.min.y + ht * 0.47;
      // VISUAL 18 DEC: the door is the cabinet's own kind (an oak frame round a glass pane), not a solid dark slab; the shelves stay
      // seen through the open front (no black 'inside' panel), and it swings to about square so it never cuts into the cabinet's side.
      const hinge = new THREE.Group();
      hinge.position.set(cx - dw / 2, cy, box.max.z + 0.025);
      const bar = 0.06;
      const pane = new THREE.Mesh(BOX, matLook('cyan', { rough: 0.15, opacity: 0.3 }));
      pane.scale.set(dw - bar, dh - bar, 0.012);
      pane.position.x = dw / 2;
      hinge.add(pane);
      for (const [sx, sy, px, py] of [[bar, dh, bar / 2, 0], [bar, dh, dw - bar / 2, 0], [dw, bar, dw / 2, dh / 2 - bar / 2], [dw, bar, dw / 2, -dh / 2 + bar / 2]] as const) {
        const b = slab('oak', sx, sy, 0.035);
        b.position.set(px, py, 0);
        hinge.add(b);
      }
      const knob = slab('gold', 0.04, 0.04, 0.04, 0.3);
      knob.position.set(dw - 0.06, 0, 0.03);
      hinge.add(knob);
      root.add(hinge);
      pose = (k) => (hinge.rotation.y = -k * 1.55);
    } else if (act === 'book') {
      const pick = item.uid % 5;
      const book = slab((['crimson', 'navy', 'forest', 'plum', 'rust'] as const)[pick]!, 0.07, Math.min(0.26, ht * 0.18), Math.min(0.22, d * 0.8));
      const y = box.min.y + ht * (0.28 + (item.uid % 3) * 0.22);
      const x = cx + (pick - 2) * w * 0.12;
      root.add(book);
      pose = (k) => {
        book.position.set(x, y, box.max.z - Math.min(0.22, d * 0.8) / 2 + k * 0.14);
        book.rotation.z = k * 0.12;
      };
    } else {
      // A lid hinged on the back top edge; the dark inside shows while it is up.
      const color = act === 'chest' ? 'gold' : act === 'chomp' ? 'oak' : 'walnut';
      const inside = slab('ink', w * 0.84, 0.004, d * 0.78);
      inside.position.set(cx, box.max.y + 0.003, cz);
      const hinge = new THREE.Group();
      hinge.position.set(cx, box.max.y + 0.004, box.min.z);
      const lid = slab(color, w * 1.02, 0.05, d * 1.02);
      lid.position.set(0, 0.025, d / 2);
      hinge.add(lid);
      root.add(inside, hinge);
      const max = act === 'chomp' ? 0.75 : act === 'lid' ? 1.25 : 1.1;
      pose = (k) => (hinge.rotation.x = -k * max);
      if (act === 'chest') opened = () => sparks(pointOn(model, box, 0.5, 1, 0.5), 'gold', 8, 1.1);
    }
    pokes.set(item.uid, { uid: item.uid, act, model, root, start: nowS, hold, pose, ...(opened ? { opened } : {}) });
  }

  // ---------- Curtains ----------
  function drawCurtain(item: FurnitureItem, model: THREE.Group): void {
    let c = curtains.get(item.uid);
    if (!c || c.model !== model) {
      if (c) c.model.remove(c.root);
      const box = localBox(model);
      const root = attach(model);
      const span = box.max.x - box.min.x;
      const ht = box.max.y - box.min.y;
      const cx = (box.min.x + box.max.x) / 2;
      const pw = span * 0.27;
      const panels = [-1, 1].map((s) => {
        const p = slab('green', pw, ht * 0.8, 0.05);
        p.position.set(cx + s * span * 0.38, box.min.y + ht * 0.48, box.max.z - 0.03);
        root.add(p);
        return { p, s };
      });
      const pose = (k: number): void => {
        for (const { p, s } of panels) p.position.x = cx + s * (span * 0.38 + (pw / 2 - span * 0.38) * k);
      };
      c = { model, root, k: 0, target: 0, pose };
      curtains.set(item.uid, c);
    }
    c.target = c.target === 1 ? 0 : 1;
    h.sfx('rustle');
  }

  // ---------- The acts ----------
  function play(item: FurnitureItem, act: InteractiveAct, r?: UseResult): boolean {
    const model = view.model(item.uid);
    if (!model) return false;
    switch (act) {
      case 'door':
        h.sfx('door');
        startPoke(item, 'door', model, POKE_HOLD_S.door);
        return true;
      case 'book':
        h.sfx('click');
        startPoke(item, 'book', model, POKE_HOLD_S.book);
        return true;
      case 'chest':
        h.sfx('door');
        startPoke(item, 'chest', model, POKE_HOLD_S.chest);
        return true;
      case 'chomp':
        h.sfx('click');
        startPoke(item, 'chomp', model, POKE_HOLD_S.chomp);
        return true;
      case 'lid':
        startPoke(item, 'lid', model, r?.kind === 'music' ? tuneSeconds(r.notes) : POKE_HOLD_S.lid);
        return true;
      case 'curtain':
        drawCurtain(item, model);
        return true;
      case 'light':
      case 'snuff': {
        const on = h.toggleLight(item.uid);
        const top = view.topOf(item.uid);
        h.sfx('click');
        if (top) (on ? sparks(top.clone().setY(top.y - 0.1), 'gold', 5, 0.7) : smoke(top.clone().setY(top.y - (act === 'snuff' ? 0.05 : 0.15))));
        return true;
      }
      case 'chime': {
        const hour = h.hour();
        h.tune(chimeNotes(hour));
        const box = localBox(model);
        const at = pointOn(model, box, 0.5, 0.6, 1);
        const facing = model.getWorldQuaternion(new THREE.Quaternion());
        for (const t of chimeTimes(hour)) ringAt(at, t, facing);
        return true;
      }
      case 'work':
        return h.work?.(item.uid) ?? false;
      case 'flare': {
        h.work?.(item.uid); // the bread oven's door swings open too (room/stationWork3d.ts)
        const box = localBox(model);
        const at = pointOn(model, box, 0.5, 0.3, 0.9);
        h.sfx('pourStart');
        flash(at);
        sparks(at, 'orange', 10, 1.3);
        return true;
      }
      case 'squish':
      case 'rattle': {
        // MI-9: the plush slime squashes and springs back; Rattles shakes his bones. A tap while it still moves changes nothing.
        h.sfx(act === 'squish' ? 'rustle' : 'click');
        const had = wobbles.get(item.uid);
        if (had && had.model === model) return true;
        let part: THREE.Object3D | undefined;
        model.traverse((o) => {
          if (!part && o.userData.poke !== undefined) part = o;
        });
        if (!part) return true;
        wobbles.set(item.uid, { model, part, act, start: nowS, sy: part.scale.y, sxz: part.scale.x, rz: part.rotation.z });
        return true;
      }
    }
  }

  /** A room tap (exact ray), asked LAST of the room taps: true when a D9 piece answered. Pieces with a use answer through afterUse. */
  function tap(ray: THREE.Raycaster): boolean {
    const item = view.pick(ray);
    if (!item) return false;
    const act = interactiveAct(item.typeId);
    if (!act) return false;
    const type = getFurnitureType(item.typeId);
    if (type.seats.length > 0 || (type.use !== undefined && type.use !== 'none')) return false;
    return play(item, act);
  }

  /** game/itemUse3d.ts showed a use: the clock strikes, the music box lifts its lid, a lit fireplace flares. */
  function afterUse(item: FurnitureItem, r: UseResult): void {
    const act = interactiveAct(item.typeId);
    if (!act) return;
    if (act === 'flare' && !(r.kind === 'fire' && r.on)) return;
    play(item, act, r);
  }

  // ---------- D5 a short night ----------
  let nightEl: HTMLDivElement | null = null;
  let nightAt: number | null = null;
  let wasLying = false;
  let woke = false;
  function night(nowMs: number): void {
    const lying = h.lying();
    if (lying && !wasLying) {
      nightAt = nowMs;
      woke = false;
      h.tune(LULLABY);
    }
    wasLying = lying;
    if (nightAt === null) return;
    if (!lying && !woke) {
      // Up early: straight to the wake-up.
      nightAt = nowMs - nightWake(nowMs - nightAt);
      woke = true;
    }
    const look = nightLook(nowMs - nightAt, still());
    if (!nightEl) {
      nightEl = document.createElement('div');
      nightEl.className = 'night-dim';
      nightEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;transition:none;';
      h.ui.appendChild(nightEl);
    }
    if (!look) {
      nightAt = null;
      nightEl.style.opacity = '0';
      nightEl.style.display = 'none';
      return;
    }
    // Night blue lifting into a warm morning amber.
    const r = Math.round(14 + (220 - 14) * look.warm);
    const g = Math.round(18 + (150 - 18) * look.warm);
    const b = Math.round(52 + (70 - 52) * look.warm);
    nightEl.style.display = 'block';
    nightEl.style.background = `rgb(${r},${g},${b})`;
    nightEl.style.opacity = look.dim.toFixed(3);
  }

  /** Every frame (now = ms): moves the acts and the bits, the curtains and the night. */
  function update(nowMs: number): void {
    const dt = lastMs === 0 ? 0 : Math.min(0.1, (nowMs - lastMs) / 1000);
    lastMs = nowMs;
    nowS = nowMs / 1000;
    for (const [uid, p] of pokes) {
      const model = view.model(uid);
      const k = model === p.model ? pokeOpen(p.act, nowS - p.start, p.hold, still()) : null;
      if (k === null) {
        if (p.act === 'chomp' && model === p.model) h.sfx('bite');
        p.model.remove(p.root);
        pokes.delete(uid);
        continue;
      }
      p.root.visible = k > 0.001;
      p.pose(k);
      if (k >= 1 && !p.done) {
        p.done = true;
        p.opened?.();
      }
    }
    for (const [uid, w] of wobbles) {
      const age = nowS - w.start;
      const gone = view.model(uid) !== w.model;
      if (w.act === 'squish') {
        const s = gone ? null : squishScale(age, still());
        w.part.scale.set(w.sxz * (s?.xz ?? 1), w.sy * (s?.y ?? 1), w.sxz * (s?.xz ?? 1));
        if (!s) wobbles.delete(uid);
      } else {
        const a = gone ? null : rattleAngle(age, still());
        w.part.rotation.z = w.rz + (a ?? 0);
        if (a === null) wobbles.delete(uid);
      }
    }
    for (const [uid, c] of curtains) {
      if (view.model(uid) !== c.model) {
        c.model.remove(c.root);
        curtains.delete(uid);
        continue;
      }
      c.k = curtainStep(c.k, c.target, dt, still());
      c.root.visible = c.k > 0.001;
      c.pose(c.k);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]!;
      if (b.delay > 0) {
        b.delay -= dt;
        if (b.delay > 0) continue;
        b.o.visible = true;
      }
      b.age += dt;
      b.step(b, dt);
      if (b.age < b.life) continue;
      h.scene.remove(b.o);
      (b.o.material as THREE.Material).dispose();
      bits.splice(i, 1);
    }
    night(nowMs);
  }

  return { tap, afterUse, update };
}

export type Interactive3d = ReturnType<typeof setupInteractive3d>;
