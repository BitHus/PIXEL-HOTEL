// F1 THE TAVERN CLAW (3D close-up): tap a placed 'claw_cabinet' = this panel. A small own WebGL view of the glass case with the day's
// VISIBLE prize pile (each prize is its own furniture model, shrunk, with two rings on the floor: the prong reach and the inner HOLD ring in
// its rank colour), the chute in the front-left corner, the claw with a landing shadow and a guide line.
// F1b SKILL TRY (owner 4 Dec "much too easy"): START, then the claw runs sideways (STOP), then in depth (STOP), then its head swings
// (DROP when it hangs straight); one big button, Space / Enter, or a tap on the view, each press is timed (shared/src/clawMotion.ts draws the
// same motion the rule replays). The result comes from the GameAPI (playClaw, pure skill: shared/src/claw.ts); this file only animates it:
// down, close, the GRIP METER fills against the prize's weight (a short tension beat), up (a slip drops it part way), carry, drop.
// Closing the panel mid-try plays the try at the times reached (no free practice). A tap skips the motion. Rendering only, no rules.
import * as THREE from 'three';
import {
  clawRailX,
  clawRailZ,
  clawSwing,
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
import { reportMinigame } from '../carnival/minigameBus.ts';
import { hex, matLook, U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import './claw3d.css';
import { CLAW_HOW, actionLabel, gripLine, outcomeText, refusalText, specialLine, stageHint, triesLine, type ClawStage } from './clawText.ts';

export interface Claw3dHooks {
  api: GameAPI;
  panels: Panels;
  toast: Toast;
  popups: GainPopups;
  /** The bag changed (a prize came in). */
  bagChanged?(): void;
}

/** Units per case cell in the close-up scene. */
const S = 0.42;
const CASE_H = 1.25;
/** The claw's rod length (scene units) for the swing tilt. */
const ROD = 0.9;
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
  const action = el('button', 'btn claw-drop', 'START');
  action.type = 'button';
  const earn = el('div', 'catalog-sub claw-earn', 'Extra tries come from night cards, commissions and renown.');
  const result = el('div', 'claw-result');
  const prizeList = el('div', 'claw-prizes');
  const special = el('div', 'catalog-sub claw-special');
  const how = el('div', 'catalog-sub claw-how');
  shell.body.append(tries, view, meter, action, earn, result, prizeList, special, how);
  attachItemTip(prizeList, ui);

  let v: ClawView | null = null;
  let stage: ClawStage = 'idle';
  /** When the current stage began (performance.now) and the presses so far. */
  let stageAt = 0;
  let pressX = 0;
  let pressZ = 0;
  let zDir: 1 | -1 = 1;
  /** Where the claw hangs now (case cells) and its swing offset along z. */
  let pos = { x: 0, z: 0 };
  let swing = 0;
  let raf = 0;

  // ---- the close-up scene (made on first open) ----
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  const pile = new THREE.Group();
  const claw = new THREE.Group();
  const prongs: THREE.Group[] = [];
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), new THREE.MeshBasicMaterial({ color: hex('night'), transparent: true, opacity: 0.45, depthWrite: false }));
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), new THREE.MeshBasicMaterial({ color: hex('butter'), transparent: true, opacity: 0.55 }));
  const prizeObjs = new Map<number, THREE.Group>();
  let caseW = 5;
  let caseD = 3;

  function buildCase(w: number, d: number): void {
    caseW = w;
    caseD = d;
    scene.clear();
    scene.add(new THREE.HemisphereLight('#fff1d6', '#3a2420', 1.6));
    const key = new THREE.DirectionalLight('#ffe2b0', 2.2);
    key.position.set(-2, 4, 3);
    scene.add(key);
    const lamp = new THREE.PointLight(hex('orange'), 4, 5, 1.5);
    lamp.position.set((w * S) / 2, CASE_H + 0.3, (d * S) / 2);
    scene.add(lamp);
    const W = w * S;
    const D = d * S;
    // Cabinet: wooden base under the floor, a felt floor, glass walls and a top frame.
    const wood = matLook('walnut', { rough: 0.85 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.5, D + 0.16), wood);
    base.position.set(W / 2, -0.25, D / 2);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.02, D), matLook('crimson', { rough: 1 }));
    floor.position.set(W / 2, -0.01, D / 2);
    const glassM = matLook('sky', { rough: 0.1, opacity: 0.16 });
    (glassM as THREE.MeshStandardMaterial).depthWrite = false;
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, CASE_H, 0.02), glassM);
    back.position.set(W / 2, CASE_H / 2, 0);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.02, CASE_H, D), glassM);
    left.position.set(0, CASE_H / 2, D / 2);
    const right = left.clone();
    right.position.x = W;
    // The top: an open wooden frame (a lid would hide the claw from the camera).
    const oak = matLook('oak', { rough: 0.8 });
    const top = new THREE.Group();
    for (const [w0, d0, x0, z0] of [[W + 0.16, 0.08, W / 2, 0], [0.08, D, 0, D / 2], [0.08, D, W, D / 2]] as const) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w0, 0.08, d0), oak);
      bar.position.set(x0, CASE_H + 0.04, z0);
      top.add(bar);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.03, 0.05), matLook('gold', { rough: 0.4, metal: 0.5 }));
    rail.position.set(W / 2, CASE_H - 0.05, D / 2);
    rail.name = 'rail';
    scene.add(base, floor, back, left, right, top, rail);
    // Chute: a dark hole with a brass rim.
    if (v) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(v.chuteR * S, v.chuteR * S, 0.03, 28), matLook('night', { rough: 1 }));
      hole.position.set(v.chute.x * S, 0.0, v.chute.z * S);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(v.chuteR * S, 0.018, 6, 28), matLook('gold', { rough: 0.4, metal: 0.5 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.copy(hole.position).setY(0.02);
      scene.add(hole, rim);
    }
    shadow.rotation.x = -Math.PI / 2;
    scene.add(pile, shadow, guide);
    // The claw: a rod, a hub and three prongs on pivots.
    claw.clear();
    prongs.length = 0;
    const metal = matLook('silver', { rough: 0.35, metal: 0.6 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 8), metal);
    rod.position.y = 0.72;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.09, 12), matLook('gold', { rough: 0.4, metal: 0.5 }));
    hub.position.y = 0.1;
    claw.add(rod, hub);
    for (let i = 0; i < 3; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 3) * Math.PI * 2;
      pivot.position.y = 0.08;
      const arm = new THREE.Group();
      arm.position.x = 0.07;
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.03), metal);
      a.position.set(0.02, -0.07, 0);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.03), metal);
      tip.position.set(-0.01, -0.15, 0);
      arm.add(a, tip);
      pivot.add(arm);
      claw.add(pivot);
      prongs.push(arm);
    }
    claw.scale.setScalar(1.6);
    scene.add(claw);
    camera.position.set(W / 2, 3.3, D + 2.1);
    camera.lookAt(W / 2, 0.45, D / 2 + 0.1);
  }

  /** Prong opening: 1 = wide open, 0 = closed. */
  const setOpen = (o: number): void => {
    for (const p of prongs) p.rotation.z = -0.15 - 0.55 * o;
  };

  const ring = (r: number, color: THREE.ColorRepresentation, opacity: number, width: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.001, r * S - width), Math.max(0.002, r * S), 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.006;
    return m;
  };

  function buildPile(): void {
    pile.clear();
    prizeObjs.clear();
    if (!v) return;
    for (const p of v.prizes) {
      const g = new THREE.Group();
      const t = getFurnitureType(p.id);
      const m = furnitureModel(p.id, t.w, t.d);
      const size = Math.max(t.w, t.d, t.height) / U;
      m.scale.setScalar((0.95 * S) / Math.max(0.5, size));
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
    claw.position.set(x * S, y, (z + sw) * S);
    claw.rotation.x = Math.atan2(sw * S, ROD);
    shadow.position.set(x * S, 0.008, (z + sw) * S);
    guide.position.set(x * S, y / 2, (z + sw) * S);
    guide.scale.y = Math.max(0.01, y);
  }

  /** The live claw during a try (the same motion the rule replays, shared clawMotion). */
  function stepTry(now: number): void {
    if (!v || stage === 'idle' || stage === 'busy') return;
    const m = v.motion;
    const t = now - stageAt;
    if (stage === 'x') pos = { x: clawRailX(t, m), z: 0 };
    else if (stage === 'z') pos = { x: pos.x, z: clawRailZ(t, m).pos };
    else swing = clawSwing(t, zDir, m);
    placeClaw(clawY(), pos.x, pos.z, stage === 'swing' ? swing : 0);
    if (t >= m.stageMaxMs) press(); // a stage that waits too long stops (or drops) by itself
  }

  function frame(): void {
    if (!renderer) return;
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
    renderer.render(scene, camera);
    raf = panels.open === 'claw' ? requestAnimationFrame(frame) : 0;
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
      if (stage === 'busy') return skip();
      if (stage !== 'idle') press();
    });
  }

  function drawUi(): void {
    if (!v) return;
    tries.textContent = triesLine(v);
    // S-24: how to get extra tries is said UNDER the button (TESTER 4 DEC DAY 3 #4: in the header it wrapped to 3 lines and moved the button).
    tries.title = 'Extra tries come from night cards, commissions and renown ranks.';
    earn.hidden = v.tokens > 0;
    action.textContent = actionLabel(stage, v);
    action.disabled = stage === 'busy' || (stage === 'idle' && ((v.free <= 0 && v.tokens <= 0) || v.prizes.length === 0));
    action.classList.toggle('live', stage === 'x' || stage === 'z' || stage === 'swing');
    hint.textContent = stageHint(stage);
    hint.hidden = hint.textContent === '';
    prizeList.replaceChildren(
      ...v.prizes.map((p) => {
        const row = el('div', `claw-prize${p.helped ? ' helped' : ''}`);
        tipItem(row, p.id);
        row.append(
          rarityNameEl(getFurnitureType(p.id).name, p.rank),
          el('span', 'claw-weight', ` needs ${Math.round(p.hold * 100)}%`),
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
      if ((v.free <= 0 && v.tokens <= 0) || v.prizes.length === 0) return;
      result.replaceChildren();
      meter.hidden = true;
      stage = 'x';
      stageAt = now;
      pos = { x: 0, z: 0 };
      tick(523);
    } else if (stage === 'x') {
      pressX = now - stageAt;
      pos = { x: clawRailX(pressX, v.motion), z: 0 };
      stage = 'z';
      stageAt = now;
      tick(587);
    } else if (stage === 'z') {
      pressZ = now - stageAt;
      const z = clawRailZ(pressZ, v.motion);
      pos = { x: pos.x, z: z.pos };
      zDir = z.dir;
      stage = 'swing';
      stageAt = now;
      tick(659);
    } else if (stage === 'swing') {
      void submit({ xMs: pressX, zMs: pressZ, dropMs: now - stageAt });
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
    stage = 'busy';
    drawUi();
    const r = await api.playClaw(input, tz());
    if ('refused' in r) {
      stage = 'idle';
      toast(refusalText(r.refused));
      return refresh();
    }
    reportMinigame('claw', r.prize ? 1 : 0); // L2c: a carnival booth may be listening (the claw's own rule is unchanged)
    const after = (): void => {
      stage = 'idle';
      swing = 0;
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
    const floorY = target ? 0.3 : 0.26;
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
          placeClaw(clawY() + (floorY - clawY()) * k, land.x, land.z, 0);
          claw.rotation.x = Math.atan2(swingAtDrop * S * (1 - k), ROD);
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
            target.position.set(from.x + (cx - from.x) * in1, y - 0.2, from.z + (cz - from.z) * in1);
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
          target.position.set(cx + (to.x - cx) * fall, Math.max(intoChute ? -0.3 * fall : 0, (y0 - 0.2) * (1 - fall * fall)), cz + (to.z - cz) * fall);
          target.rotation.z = fall * 1.2;
        } else if (p.name === 'carry' && target) {
          const x = cx + (chute.x - cx) * k;
          const z = cz + (chute.z - cz) * k;
          claw.position.set(x, clawY(), z);
          claw.rotation.x = 0;
          shadow.position.set(x, 0.008, z);
          guide.position.set(x, clawY() / 2, z);
          target.position.set(x, clawY() - 0.2 + Math.sin(k * Math.PI * 3) * 0.01, z);
        } else if (p.name === 'drop' && target) {
          setOpen(k);
          target.position.set(chute.x, clawY() - 0.2 - (clawY() + 0.2) * k * k, chute.z);
          sound('thud', () => window.setTimeout(() => audio3d.claw('chute'), 250));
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
    special.textContent = specialLine(v);
  }

  function showResult(o: ClawOutcome, prize: string | null, gains: GainList): void {
    if (prize) {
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
    if (action.disabled) return;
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
