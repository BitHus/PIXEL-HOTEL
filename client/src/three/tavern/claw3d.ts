// F1 THE TAVERN CLAW (3D close-up): tap a placed 'claw_cabinet' = this panel. A small own WebGL view of the glass case with the day's
// VISIBLE prize pile (each prize is its own furniture model, shrunk, with two rings on the floor: the prong reach and the inner HOLD ring in
// its rank colour), the chute in the front-left corner, the claw with a landing shadow and a guide line.
// F1b SKILL TRY (owner 4 Dec "much too easy"): START, then the claw runs sideways (STOP), then in depth (STOP), then its head swings
// (DROP when it hangs straight); one big button, Space / Enter, or a tap on the view, each press is timed (shared/src/clawMotion.ts draws the
// same motion the rule replays). The result comes from the GameAPI (playClaw, pure skill: shared/src/claw.ts); this file only animates it:
// down, close, the GRIP METER fills against the prize's weight (a short tension beat), up (a slip drops it part way), carry, drop.
// Closing the panel mid-try plays the try at the times reached (no free practice). A tap skips the motion. Rendering only, no rules.
import * as THREE from 'three';
import { DOLL_LIGHT } from '../core/dollLight.ts';
import { disposeOwn } from '../core/disposeTree.ts';
import {
  clawRailX,
  clawRailZ,
  clawLanding,
  stageMs,
  getFurnitureType,
  type ClawInput,
  type ClawOutcome,
  type ClawView,
  type GameAPI,
  type GainList,
  type Rank,
} from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { attachItemTip, tipItem } from '../../ui/itemTip.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { mayRestart, PAID_AGAIN_LABEL, reportMinigame, restartOf } from '../carnival/minigameBus.ts';
import { hex, matLook, reducedMotion, U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { frameDue } from '../core/framePace.ts';
import { rb } from '../models/chunky.ts';
import { clawSignMat } from '../models/chunky5.ts';
import { clawHead, PILE_COLORS } from '../models/clawParts.ts';
import './claw3d.css';
import { CLAW_CLOSE_NOTE, CLAW_HOW, isPrimaryPress, actionLabel, gripLine, gripNeeded, outcomeText, refusalText, specialLine, stageHint, triesLine, type ClawStage } from './clawText.ts';

export interface Claw3dHooks {
  api: GameAPI;
  panels: Panels;
  toast: Toast;
  popups: GainPopups;
  /** The bag changed (a prize came in). */
  bagChanged?(): void;
}

/** Only the rings and filler buffers belong to this pile. Furniture models and filler materials are shared. */
export function clearPile(pile: THREE.Group, rings: THREE.Mesh[]): void {
  rings.forEach(disposeOwn);
  rings.length = 0;
  for (const o of pile.children) {
    if (o instanceof THREE.InstancedMesh) {
      o.dispose();
      o.geometry.dispose();
    }
  }
  pile.clear();
}

/** Units per case cell in the close-up scene. */
const S = 0.42;
const CASE_H = 1.25;
/** Claw redesign 9 Dec (look only): the head's scale, how far under the hub a held prize hangs, the gantry height. */
const HEAD = 1.55;
const HANG = 0.3;
const TOP = CASE_H - 0.06;
/** A tiny stable hash (filler ball jitter): the pile looks the same every frame and every open. */
const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const RING_COLOR: Record<Rank, 'cream' | 'silver' | 'gold' | 'magenta'> = { common: 'cream', rare: 'silver', ultra_rare: 'gold', legendary: 'magenta' };
const tz = (): number => new Date().getTimezoneOffset();
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

type PhaseName = 'down' | 'close' | 'tension' | 'up' | 'slip' | 'carry' | 'drop' | 'open';
interface Phase {
  name: PhaseName;
  ms: number;
}

export function setupClaw3d(ui: HTMLElement, h: Claw3dHooks) {
  const { api, panels, toast, popups } = h;
  const shell = panelShell(ui, 'claw-panel', 'Tavern claw');
  const tries = el('div', 'catalog-sub claw-tries');
  const view = el('div', 'claw-view');
  const hint = el('div', 'claw-hint');
  view.append(hint);
  const meter = el('div', 'claw-meter');
  const meterFill = el('div', 'claw-meter-fill');
  const meterLine = el('div', 'claw-meter-line');
  const meterText = el('div', 'claw-meter-text');
  meter.append(meterFill, meterLine, meterText);
  meter.hidden = true;
  const action = el('button', 'btn primary claw-drop', 'START');
  action.type = 'button';
  const earn = el('div', 'catalog-sub claw-earn', 'Extra tries come from night cards, commissions and renown.');
  const closeNote = el('div', 'catalog-sub claw-earn', CLAW_CLOSE_NOTE);
  const result = el('div', 'claw-result');
  const prizeList = el('div', 'claw-prizes');
  const special = el('div', 'catalog-sub claw-special');
  const how = el('div', 'catalog-sub claw-how');
  shell.body.append(tries, view, meter, action, closeNote, earn, result, prizeList, special, how);
  attachItemTip(prizeList, ui);

  let v: ClawView | null = null;
  let stage: ClawStage = 'idle';
  /** When the current stage began (performance.now) and the presses so far. */
  let stageAt = 0;
  let pressX = 0;
  let pressZ = 0;
  /** Where the carriage hangs now (case cells). */
  let pos = { x: 0, z: 0 };
  let raf = 0;
  /** FRAME CAP (core/framePace.ts), like the game: a 120 Hz phone draws 60 a second. The try itself runs on real time. */
  const capped = matchMedia('(pointer: coarse)').matches;
  let drawnAt = Number.NEGATIVE_INFINITY;

  // ---- the close-up scene (made on first open) ----
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  const pile = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  const claw = new THREE.Group();
  let head = clawHead(matLook('silver', { rough: 0.3, metal: 0.6 }));
  const steel = matLook('steel', { rough: 0.4, metal: 0.6 });
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), steel);
  const bridge = new THREE.Group();
  const carriage = new THREE.Group();
  /** Bulbs along the front lip (one instanced mesh, colours chase) and the win confetti (one instanced mesh). */
  let bulbs: THREE.InstancedMesh | null = null;
  const BULB_ON = [new THREE.Color(hex('butter')), new THREE.Color(hex('orange')), new THREE.Color(hex('rose'))];
  const BULB_OFF = new THREE.Color(hex('walnut'));
  let winAt = -1e9;
  const CONF_N = 44;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.085, 0.055), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF_N);
  const conf = Array.from({ length: CONF_N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, s: 0 }));
  let confAt = -1e9;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), new THREE.MeshBasicMaterial({ color: hex('night'), transparent: true, opacity: 0.45, depthWrite: false }));
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), new THREE.MeshBasicMaterial({ color: hex('butter'), transparent: true, opacity: 0.55 }));
  const prizeObjs = new Map<number, THREE.Group>();
  let caseW = 5;
  let caseD = 3;

  function buildCase(w: number, d: number): void {
    caseW = w;
    caseD = d;
    scene.clear();
    scene.add(new THREE.HemisphereLight(DOLL_LIGHT.sky, DOLL_LIGHT.ground, 1.6));
    const key = new THREE.DirectionalLight(DOLL_LIGHT.key, 2.2);
    key.position.set(-2, 4, 3);
    scene.add(key);
    const lamp = new THREE.PointLight('#ffd9b0', 3, 5, 1.5);
    lamp.position.set((w * S) / 2, CASE_H + 0.3, (d * S) / 2);
    scene.add(lamp);
    const W = w * S;
    const D = d * S;
    // Claw redesign 9 Dec: the same cabinet as in the room, seen from the player's spot: a crimson body with a gold band and a
    // bulb lip, oak corner posts, a LIT plum back wall, glass sides with glints, a brass gantry (side rails, a bridge
    // and a red carriage that ride with the claw) and the CLAW marquee on top.
    const brassM = matLook('gold', { rough: 0.35, metal: 0.5 });
    const glossRed = matLook('crimson', { rough: 0.22, metal: 0.05 });
    rb(scene, W + 0.3, 0.55, D + 0.3, glossRed, W / 2, -0.58, D / 2, 0.08);
    rb(scene, W + 0.32, 0.05, D + 0.32, brassM, W / 2, -0.06, D / 2, 0.02);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.02, D), matLook('crimson', { rough: 1 }));
    floor.position.set(W / 2, -0.01, D / 2);
    scene.add(floor);
    // The back wall: plum, softly lit, a dotted lattice (canvas, nearest filter).
    const backTex = (() => {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 48;
      const g = c.getContext('2d')!;
      g.fillStyle = '#3e2731';
      g.fillRect(0, 0, 96, 48);
      g.fillStyle = '#68386c';
      for (let y = 0; y < 48; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < 96; x += 8) g.fillRect(x + 3, y + 3, 2, 2);
      const t = new THREE.CanvasTexture(c);
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, CASE_H), new THREE.MeshStandardMaterial({ map: backTex, emissiveMap: backTex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.4, roughness: 0.8 }));
    back.position.set(W / 2, CASE_H / 2, -0.01);
    scene.add(back);
    // Glass sides (with two glints each) and four oak posts with brass ball tops.
    const glassM = matLook('sky', { rough: 0.1, opacity: 0.14 });
    const shine = matLook('white', { rough: 0.1, opacity: 0.35, glow: 0.4 });
    for (const x of [0, W]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, CASE_H, D), glassM);
      side.position.set(x, CASE_H / 2, D / 2);
      scene.add(side);
      for (const [z0, len, wd] of [[0.3, 0.5, 0.05], [0.55, 0.3, 0.025]] as const) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(wd, len), shine);
        s.position.set(x + (x === 0 ? 0.015 : -0.015), CASE_H * 0.55, D * z0);
        s.rotation.set(0, Math.PI / 2, 0.55);
        scene.add(s);
      }
    }
    const oak = matLook('oak', { rough: 0.7 });
    for (const x of [0, W]) for (const z of [0, D]) {
      rb(scene, 0.09, CASE_H + 0.06, 0.09, oak, x, -0.04, z, 0.03);
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 7), brassM);
      k.position.set(x, CASE_H + 0.08, z);
      scene.add(k);
    }
    // The top frame (back and sides only: a lid would hide the claw), a light strip and the marquee above the back.
    rb(scene, W + 0.1, 0.08, 0.09, oak, W / 2, CASE_H, 0, 0.03);
    for (const x of [0, W]) rb(scene, 0.09, 0.08, D, oak, x, CASE_H, D / 2, 0.03);
    rb(scene, W * 0.6, 0.3, 0.06, matLook('walnut', { rough: 0.7 }), W / 2, CASE_H + 0.02, -0.03, 0.04);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.52, W * 0.52 * (26 / 64)), clawSignMat());
    sign.position.set(W / 2, CASE_H + 0.24, 0.05);
    scene.add(sign);
    // The gantry: two brass rails along the depth, a bridge across that rides in depth, a red carriage on it.
    for (const x of [0.06, W - 0.06]) rb(scene, 0.05, 0.04, D, brassM, x, TOP - 0.02, D / 2, 0.015);
    bridge.clear();
    rb(bridge, W - 0.1, 0.035, 0.06, brassM, W / 2, -0.018, 0, 0.015);
    carriage.clear();
    rb(carriage, 0.13, 0.08, 0.11, matLook('red', { rough: 0.25 }), 0, -0.07, 0, 0.03);
    scene.add(bridge, carriage, cable);
    // The front lip: a row of bulbs whose colours chase (instanced: one draw call).
    const nB = Math.max(6, Math.round(W / 0.14));
    bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial(), nB);
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < nB; i++) {
      mtx.makeTranslation(-0.1 + ((W + 0.2) * (i + 0.5)) / nB, -0.12, D + 0.16);
      bulbs.setMatrixAt(i, mtx);
      bulbs.setColorAt(i, BULB_ON[i % 3]!);
    }
    scene.add(bulbs);
    // Chute: a dark hole, a low clear wall and a red rim.
    if (v) {
      const r = v.chuteR * S;
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.03, 28), matLook('ink', { rough: 1 }));
      hole.position.set(v.chute.x * S, 0.0, v.chute.z * S);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 28, 1, true), matLook('cyan', { rough: 0.1, opacity: 0.25 }));
      wall.position.copy(hole.position).setY(0.07);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 6, 28), matLook('red', { rough: 0.25 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.copy(hole.position).setY(0.14);
      scene.add(hole, wall, rim);
    }
    shadow.rotation.x = -Math.PI / 2;
    confetti.visible = false;
    confetti.frustumCulled = false;
    scene.add(pile, shadow, guide, confetti);
    // The claw: the shared jointed head (models/clawParts.ts), scaled for the close-up.
    claw.clear();
    head = clawHead(matLook('silver', { rough: 0.3, metal: 0.6 }));
    claw.add(head.group);
    claw.scale.setScalar(HEAD);
    scene.add(claw);
    camera.position.set(W / 2, 3.1, D + 2.2);
    camera.lookAt(W / 2, 0.7, D / 2 + 0.05);
  }

  /** Prong opening: 1 = wide open, 0 = closed. */
  const setOpen = (o: number): void => head.setOpen(o);

  /** Head at (xs, y, zs), carriage at depth cz (scene units): the bridge and the carriage ride along, the cable joins them. */
  function rig(xs: number, y: number, zs: number, cz: number): void {
    claw.position.set(xs, y, zs);
    const top = TOP - 0.1;
    const yb = y + 0.1 * HEAD;
    const dy = Math.max(0.01, top - yb);
    const dz = cz - zs;
    claw.rotation.x = -Math.atan2(zs - cz, dy + 0.3);
    bridge.position.set(0, TOP, cz);
    carriage.position.set(xs, TOP, cz);
    cable.position.set(xs, (top + yb) / 2, (cz + zs) / 2);
    cable.scale.y = Math.hypot(dy, dz);
    cable.rotation.x = Math.atan2(dz, dy);
    shadow.position.set(xs, 0.008, zs);
    guide.position.set(xs, y / 2, zs);
    guide.scale.y = Math.max(0.01, y);
  }

  /** The win burst: confetti from the chute (skipped with reduced motion). */
  function burst(): void {
    winAt = performance.now();
    if (reducedMotion() || !v) return;
    confAt = winAt;
    const c = new THREE.Color();
    conf.forEach((q, i) => {
      q.p.set(v!.chute.x * S, 0.15, v!.chute.z * S);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.4 + Math.random() * 0.6;
      q.v.set(Math.cos(a) * sp * 0.7 + 0.25, 1.5 + Math.random() * 0.8, Math.sin(a) * sp * 0.4 - 0.15);
      q.r = Math.random() * 6;
      q.s = 0.7 + Math.random() * 0.6;
      confetti.setColorAt(i, c.set(hex(PILE_COLORS[i % PILE_COLORS.length]!)));
    });
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
    confetti.visible = true;
  }

  const CONF_MS = 2400;
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const tmpS = new THREE.Vector3();
  /** Per frame: the bulbs chase (they flash after a win; still with reduced motion) and the confetti falls. */
  function lights(now: number): void {
    if (bulbs) {
      const still = reducedMotion();
      const won = now - winAt < 1400;
      const step = Math.floor(now / (won ? 90 : 260));
      for (let i = 0; i < bulbs.count; i++) {
        const on = still ? true : won ? step % 2 === 0 : (i + step) % 3 !== 0;
        bulbs.setColorAt(i, on ? BULB_ON[(i + (won && !still ? step : 0)) % 3]! : BULB_OFF);
      }
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    }
    if (!confetti.visible) return;
    const t = (now - confAt) / 1000;
    if (t * 1000 > CONF_MS) {
      confetti.visible = false;
      return;
    }
    conf.forEach((q, i) => {
      const x = q.p.x + q.v.x * t;
      const y = q.p.y + q.v.y * t - 1.1 * t * t;
      const z = q.p.z + q.v.z * t;
      tmpQ.setFromEuler(tmpE.set(q.r + t * 7, q.r * 2 + t * 5, 0));
      const k = Math.max(0, Math.min(1, (1 - t / (CONF_MS / 1000)) * 3.3)) * q.s;
      tmpM.compose(tmpS.set(x, Math.max(0.01, y), z), tmpQ, new THREE.Vector3(k, k, k));
      confetti.setMatrixAt(i, tmpM);
    });
    confetti.instanceMatrix.needsUpdate = true;
  }

  const ring = (r: number, color: THREE.ColorRepresentation, opacity: number, width: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.001, r * S - width), Math.max(0.002, r * S), 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.006;
    rings.push(m);
    return m;
  };

  function buildPile(): void {
    clearPile(pile, rings);
    prizeObjs.clear();
    if (!v) return;
    // A plump pile (decor, never a prize): bright filler balls everywhere EXCEPT inside a prize's reach ring and the chute,
    // so the rings and the prizes stay readable. One instanced mesh; a stable hash, so the pile never jumps.
    const free = (x: number, z: number, r: number): boolean =>
      v!.prizes.every((p) => Math.hypot(p.x - x, p.z - z) > p.reach + r + 0.06) && Math.hypot(v!.chute.x - x, v!.chute.z - z) > v!.chuteR + r + 0.08;
    const balls: [number, number, number, number][] = [];
    for (let z = 0.18; z < caseD - 0.1; z += 0.33) {
      for (let x = 0.18; x < caseW - 0.1; x += 0.33) {
        const jx = x + (hash(x, z) - 0.5) * 0.16;
        const jz = z + (hash(z, x) - 0.5) * 0.16;
        const r = 0.12 + hash(x * 3, z * 7) * 0.05;
        if (!free(jx, jz, r)) continue;
        // A mound: higher toward the back wall.
        balls.push([jx, r * 0.7 + (1 - jz / caseD) * 0.08 / S, jz, r]);
      }
    }
    if (balls.length) {
      const fill = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), matLook('white', { rough: 0.3, metal: 0.02 }), balls.length);
      const mtx = new THREE.Matrix4();
      const c = new THREE.Color();
      balls.forEach(([x, y, z, r], i) => {
        mtx.makeScale(r * S, r * S, r * S).setPosition(x * S, y * S, z * S);
        fill.setMatrixAt(i, mtx);
        fill.setColorAt(i, c.set(hex(PILE_COLORS[(i * 5 + 3) % PILE_COLORS.length]!)));
      });
      pile.add(fill);
    }
    for (const p of v.prizes) {
      const g = new THREE.Group();
      const t = getFurnitureType(p.id);
      const m = furnitureModel(p.id, t.w, t.d);
      const size = Math.max(t.w, t.d, t.height) / U;
      m.scale.setScalar((1.08 * S) / Math.max(0.5, size));
      if (t.wall) m.rotation.x = -0.5; // a flat prize leans back on the pile
      g.add(m);
      // Outer ring = the prong reach (closes on it), inner ring = it HOLDS (both drawn: no hidden odds).
      const c = hex(RING_COLOR[p.rank]);
      g.add(ring(p.reach, c, 0.3, 0.008), ring(p.win, c, p.helped ? 0.95 : 0.7, 0.016));
      g.position.set(p.x * S, 0, p.z * S);
      pile.add(g);
      prizeObjs.set(p.slot, g);
    }
  }

  const clawY = (): number => CASE_H - 0.15;
  /** The claw hangs over (x, z) with a swing offset `sw` (cells) along z; the shadow marks where it would land. */
  function placeClaw(y = clawY(), x = pos.x, z = pos.z, sw = 0): void {
    rig(x * S, y, (z + sw) * S, z * S);
  }

  /** How long this stage runs, stopped at the longest the rule counts: after a pause (another tab) the claw is where the rule says. */
  const stageTime = (now: number, m: ClawView['motion']): number => stageMs(now - stageAt, m) ?? 0;

  /** The live claw during a try (the same motion the rule replays, shared clawMotion). */
  function stepTry(now: number): void {
    if (!v || stage === 'idle' || stage === 'busy') return;
    const m = v.motion;
    const t = stageTime(now, m);
    if (stage === 'x') pos = { x: clawRailX(t, m), z: 0 };
    else if (stage === 'z') pos = { x: pos.x, z: clawRailZ(t, m).pos };
    const land = stage === 'swing' ? clawLanding({ xMs: pressX, zMs: pressZ, dropMs: t }, m) : null;
    placeClaw(clawY(), pos.x, pos.z, land ? land.z - pos.z : 0);
    if (t >= m.stageMaxMs) press(); // a stage that waits too long stops (or drops) by itself
  }

  function frame(beat: number): void {
    if (!renderer) return;
    raf = panels.open === 'claw' ? requestAnimationFrame(frame) : 0; // asked first: a skipped beat keeps the loop alive
    if (capped && !frameDue(beat, drawnAt)) return;
    drawnAt = beat;
    const w = Math.max(1, view.clientWidth);
    const hgt = Math.max(1, view.clientHeight);
    const c = renderer.domElement;
    if (c.width !== Math.round(w * renderer.getPixelRatio()) || c.height !== Math.round(hgt * renderer.getPixelRatio())) {
      renderer.setSize(w, hgt, false);
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    }
    const now = performance.now();
    stepTry(now);
    anim?.(now);
    lights(now);
    renderer.render(scene, camera);
  }
  const kick = (): void => {
    if (!raf && panels.open === 'claw') raf = requestAnimationFrame(frame);
  };

  function ensureRenderer(): void {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const c = renderer.domElement;
    c.className = 'claw-canvas';
    c.style.touchAction = 'none';
    view.insertBefore(c, hint);
    // During a try a tap on the view = the next press (pointerdown: the press time is the touch); during the motion it skips.
    // It never STARTS a try (only the button does), so a stray touch never spends one.
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!isPrimaryPress(e)) return;
      if (stage === 'busy') return skip();
      if (stage !== 'idle') press();
    });
  }

  function drawUi(): void {
    if (!v) return;
    tries.textContent = triesLine(v);
    special.textContent = specialLine(v);
    // S-24: how to get extra tries is said UNDER the button (TESTER 4 DEC DAY 3 #4: in the header it wrapped to 3 lines and moved the button).
    tries.title = 'Extra tries come from night cards, commissions and renown ranks.';
    earn.hidden = v.tokens > 0;
    // At the fair a paid try is over: the next one takes a ticket (carnival/minigameBus.ts).
    action.textContent = stage === 'idle' && restartOf('claw', false) === 'ticket' ? `${PAID_AGAIN_LABEL} + 1 try` : actionLabel(stage, v);
    action.disabled = stage === 'busy' || (stage === 'idle' && ((v.free <= 0 && v.tokens <= 0) || v.prizes.length === 0));
    action.classList.toggle('live', stage === 'x' || stage === 'z' || stage === 'swing');
    action.dataset.stage = stage;
    view.dataset.stage = stage;
    hint.textContent = stageHint(stage);
    hint.hidden = hint.textContent === '';
    prizeList.replaceChildren(
      ...v.prizes.map((p) => {
        const row = el('div', `claw-prize${p.helped ? ' helped' : ''}`);
        row.style.setProperty('--rank', hex(RING_COLOR[p.rank]));
        tipItem(row, p.id);
        row.append(
          rarityNameEl(getFurnitureType(p.id).name, p.rank),
          el('span', 'claw-weight', ` ${gripNeeded(p.hold)}`),
          el('span', 'claw-grip', p.helped ? ' grips better' : p.misses > 0 ? ` ${p.misses} miss` : ''),
        );
        return row;
      }),
    );
    if (v.prizes.length === 0) prizeList.append(el('div', 'catalog-sub', 'The case is empty: a new pile comes tomorrow.'));
  }

  /** The grip meter: fill = grip so far (0..1), the line = the prize's weight. */
  function setMeter(fill: number, grip: number, hold: number): void {
    meter.hidden = false;
    meterFill.style.width = `${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%`;
    meterLine.style.left = `${Math.round(hold * 100)}%`;
    meter.classList.toggle('holds', fill >= hold && grip >= hold);
    meterText.textContent = gripLine(fill, hold);
  }

  // ---- the three presses ----
  const tick = (hz: number): void => audio3d.tune([[hz, 45]]);

  function press(): void {
    if (!v) return;
    const now = performance.now();
    if (stage === 'idle') {
      if ((v.free <= 0 && v.tokens <= 0) || v.prizes.length === 0 || !mayRestart('claw', false)) return;
      result.replaceChildren();
      result.classList.remove('win', 'miss');
      view.classList.remove('win', 'miss');
      meter.hidden = true;
      stage = 'x';
      stageAt = now;
      pos = { x: 0, z: 0 };
      tick(523);
    } else if (stage === 'x') {
      pressX = stageTime(now, v.motion);
      pos = { x: clawRailX(pressX, v.motion), z: 0 };
      stage = 'z';
      stageAt = now;
      tick(587);
    } else if (stage === 'z') {
      pressZ = stageTime(now, v.motion);
      const z = clawRailZ(pressZ, v.motion);
      pos = { x: pos.x, z: z.pos };
      stage = 'swing';
      stageAt = now;
      tick(659);
    } else if (stage === 'swing') {
      void submit({ xMs: pressX, zMs: pressZ, dropMs: stageTime(now, v.motion) });
      return;
    } else return;
    drawUi();
    kick();
  }

  /** Mid-try and the panel closes: the try is played at the times reached (it was started; no free practice). */
  function finishEarly(): void {
    if (stage !== 'x' && stage !== 'z' && stage !== 'swing') return;
    const t = performance.now() - stageAt;
    const input: ClawInput =
      stage === 'x' ? { xMs: t, zMs: 0, dropMs: 0 } : stage === 'z' ? { xMs: pressX, zMs: t, dropMs: 0 } : { xMs: pressX, zMs: pressZ, dropMs: t };
    void submit(input, true);
  }

  async function submit(input: ClawInput, quiet = false): Promise<void> {
    if (!v) return;
    stage = 'busy';
    drawUi();
    const r = await api.playClaw({ ...input, pileDay: v.day }, tz());
    if ('refused' in r) {
      stage = 'idle';
      toast(refusalText(r.refused));
      return refresh();
    }
    const after = (): void => {
      // L2c: a carnival booth may be listening. Only now: it says 'prize token' or 'no token', and the claw was still going down (25 Dec 2026).
      reportMinigame('claw', r.prize ? 1 : 0);
      stage = 'idle';
      v = r.view;
      showResult(r.outcome, r.prize, r.gains);
      buildPile();
      setOpen(1);
      placeClaw();
      drawUi();
    };
    if (quiet || panels.open !== 'claw') {
      after();
      toast(outcomeText(r.outcome));
      return;
    }
    play(r.outcome, after);
  }

  // ---- the grab and its motion ----
  let anim: ((now: number) => void) | null = null;
  let finish: (() => void) | null = null;
  const skip = (): void => {
    if (finish) {
      const f = finish;
      finish = null;
      anim = null;
      f();
    }
  };

  function play(o: ClawOutcome, done: () => void): void {
    const target = o.kind === 'empty' ? null : (prizeObjs.get(o.slot) ?? null);
    const won = o.kind === 'grab';
    const lifted = o.kind !== 'empty' && o.kind !== 'grab' && o.lifted;
    const grip = o.kind === 'empty' ? 0 : o.grip;
    const hold = o.kind === 'empty' ? 1 : o.hold;
    const land = o.land;
    // The claw lands where the rule says (the same point the shadow showed at the drop).
    const swingAtDrop = land.z - pos.z;
    pos = { x: land.x, z: land.z };
    const floorY = target ? 0.44 : 0.4;
    const phases: Phase[] = [
      { name: 'down', ms: 700 },
      { name: 'close', ms: 300 },
      ...(target ? [{ name: 'tension', ms: 520 } as Phase] : []),
      ...(lifted ? [{ name: 'up', ms: 520 } as Phase, { name: 'slip', ms: 520 } as Phase] : [{ name: 'up', ms: 700 } as Phase]),
      ...(won ? [{ name: 'carry', ms: 650 } as Phase, { name: 'drop', ms: 450 } as Phase] : []),
      { name: 'open', ms: 250 },
    ];
    const start = performance.now();
    const total = phases.reduce((a, p) => a + p.ms, 0);
    const from = target ? target.position.clone() : null;
    const chute = v ? new THREE.Vector3(v.chute.x * S, 0, v.chute.z * S) : new THREE.Vector3();
    const slideTo = o.kind === 'nudge' || o.kind === 'chute' ? new THREE.Vector3(o.to.x * S, 0, o.to.z * S) : null;
    const intoChute = o.kind === 'chute';
    /** A slip happens at this share of the lift: a better grip gets it higher before it lets go. */
    const slipAt = Math.max(0.15, Math.min(0.9, grip / Math.max(0.01, hold)));
    let said = '';
    const sound = (name: string, f: () => void): void => {
      if (said.includes(`|${name}`)) return;
      said += `|${name}`;
      f();
    };
    if (target && !lifted && !won) setMeter(0, 0, hold);
    audio3d.claw('down');
    anim = (now) => {
      let t = now - start;
      if (t >= total) {
        finish = null;
        anim = null;
        done();
        return;
      }
      for (const p of phases) {
        if (t > p.ms) {
          t -= p.ms;
          continue;
        }
        const k = ease(t / p.ms);
        const cx = pos.x * S;
        const cz = pos.z * S;
        if (p.name === 'down') {
          setOpen(1);
          // The swing settles as it goes down (it landed where the shadow was).
          rig(land.x * S, clawY() + (floorY - clawY()) * k, land.z * S, (land.z - swingAtDrop * (1 - k)) * S);
        } else if (p.name === 'close') {
          sound('close', () => audio3d.claw('close'));
          setOpen(1 - k * (target ? 0.8 : 1));
          if (target && !lifted && !won && slideTo && from) {
            // A prong edge pushes it (no lift).
            target.position.lerpVectors(from, slideTo, k);
            target.rotation.z = Math.sin(k * Math.PI) * 0.35;
            if (intoChute) target.position.y = -0.3 * Math.max(0, k - 0.6) * 2.5;
            sound('almost', () => audio3d.claw(intoChute ? 'chute' : 'almost'));
          }
        } else if (p.name === 'tension') {
          // The anticipation beat: the meter fills to the grip, the prize jiggles, the motor strains.
          sound('creak', () => audio3d.tune([[147, 160], [156, 160], [165, 200]]));
          setMeter(grip * k, grip, hold);
          if (target && (won || lifted) && from) {
            target.position.set(from.x + Math.sin(t * 0.09) * 0.006, 0.01 * k, from.z);
            target.rotation.z = Math.sin(t * 0.07) * 0.06 * (1 - grip);
          }
        } else if (p.name === 'up') {
          sound('up', () => audio3d.claw('up'));
          const lift = lifted ? slipAt * k : k;
          const y = floorY + (clawY() - floorY) * lift;
          placeClaw(y, land.x, land.z, 0);
          if ((won || lifted) && target && from) {
            // The prize swings in under the claw's hub as it rises (an off-centre grab hangs crooked).
            const in1 = Math.min(1, k * 2);
            target.position.set(from.x + (cx - from.x) * in1, y - HANG, from.z + (cz - from.z) * in1);
            target.rotation.z = lifted ? Math.sin(t * 0.05) * 0.25 * k : 0;
          }
        } else if (p.name === 'slip' && target) {
          // It lets go: the prize tumbles back and slides toward the chute; the claw goes on up empty.
          sound('slip', () => audio3d.claw(intoChute ? 'chute' : 'almost'));
          setOpen(0.2 + 0.8 * Math.min(1, k * 3));
          const y0 = floorY + (clawY() - floorY) * slipAt;
          placeClaw(y0 + (clawY() - y0) * k, land.x, land.z, 0);
          const fall = Math.min(1, (t / p.ms) * 1.6);
          const to = slideTo ?? from ?? new THREE.Vector3(cx, 0, cz);
          target.position.set(cx + (to.x - cx) * fall, Math.max(intoChute ? -0.3 * fall : 0, (y0 - HANG) * (1 - fall * fall)), cz + (to.z - cz) * fall);
          target.rotation.z = fall * 1.2;
        } else if (p.name === 'carry' && target) {
          const x = cx + (chute.x - cx) * k;
          const z = cz + (chute.z - cz) * k;
          rig(x, clawY(), z, z);
          target.position.set(x, clawY() - HANG + Math.sin(k * Math.PI * 3) * 0.01, z);
        } else if (p.name === 'drop' && target) {
          setOpen(k);
          target.position.set(chute.x, clawY() - HANG - (clawY() + HANG) * k * k, chute.z);
          sound('thud', () => window.setTimeout(() => audio3d.claw('chute'), 250));
          if (k > 0.85) sound('burst', burst);
        } else if (p.name === 'open') {
          setOpen(k);
        }
        break;
      }
    };
    finish = () => {
      if (target) setMeter(grip, grip, hold);
      done();
    };
    kick();
  }

  async function refresh(): Promise<void> {
    const first = v === null;
    v = await api.getClaw(tz());
    if (first || caseW !== v.caseW || caseD !== v.caseD) buildCase(v.caseW, v.caseD);
    buildPile();
    setOpen(1);
    if (stage === 'idle') pos = { x: 0, z: 0 };
    placeClaw();
    drawUi();
  }

  function showResult(o: ClawOutcome, prize: string | null, gains: GainList): void {
    // The win / miss moment (look only): the result card and the view frame light up gold, or a soft red nudge.
    result.classList.remove('win', 'miss');
    view.classList.remove('win', 'miss');
    void result.offsetWidth; // restart the CSS animation
    result.classList.add(prize ? 'win' : 'miss');
    view.classList.add(prize ? 'win' : 'miss');
    if (prize) {
      if (performance.now() - winAt > 2000) burst();
      const t = getFurnitureType(prize);
      result.replaceChildren(el('span', '', o.kind === 'chute' ? 'Into the chute: ' : 'Got it: '), rarityNameEl(t.name, t.rank), el('span', '', '. It is in your bag.'));
      popups.show(gains);
      audio3d.find(t.rank);
      h.bagChanged?.();
      return;
    }
    result.textContent = outcomeText(o);
  }

  // Pointerdown: the press time is when the finger lands (a click would add the lift-off delay).
  action.addEventListener('pointerdown', (e) => {
    if (action.disabled || !isPrimaryPress(e)) return;
    e.preventDefault();
    press();
  });
  // Keyboard activation of the focused button (Enter / Space) is handled below; a click without a pointer (assistive tech) still presses.
  let keyAt = 0;
  action.addEventListener('click', (e) => {
    if (e.detail === 0 && !action.disabled && performance.now() - keyAt > 400) press();
  });

  // PC: Space or Enter = the next press (only while this panel is open); during the grab motion it skips.
  window.addEventListener(
    'keydown',
    (e) => {
      if (panels.open !== 'claw') return;
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      keyAt = performance.now();
      if (e.repeat) return;
      if (stage === 'busy') skip();
      else press();
    },
    true,
  );

  how.textContent = CLAW_HOW;

  panels.add(
    'claw',
    shell.el,
    () => {
      ensureRenderer();
      kick();
    },
    () => {
      finishEarly();
      skip();
      cancelAnimationFrame(raf);
      raf = 0;
    },
  );

  return {
    /** Opens the close-up (the cabinet was tapped). */
    open(): void {
      void refresh().then(() => {
        panels.show('claw');
        kick();
      });
    },
  };
}
