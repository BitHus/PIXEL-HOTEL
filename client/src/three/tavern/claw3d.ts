// F1 THE TAVERN CLAW (3D close-up): tap a placed 'claw_cabinet' = this panel. A small own WebGL view of the glass case with the day's
// VISIBLE prize pile (each prize is its own furniture model, shrunk, with its grip ring on the floor in its rank colour), the chute in the
// front-left corner, the claw with a landing shadow and a guide line. Aim: two steps on a phone (slider sideways, release, slider for
// depth), or one drag on the view, or the arrow keys on PC; DROP (button, Space or Enter). The result comes from the GameAPI (playClaw,
// pure skill: shared/src/claw.ts); this file only animates it: down, close, (slide), up, carry to the chute, drop. A tap skips the motion.
// Rendering only, no rules.
import * as THREE from 'three';
import { getFurnitureType, type ClawOutcome, type ClawView, type GameAPI, type GainList, type Rank } from '@pixel-hotel/shared';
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
import { CLAW_HOW, dropLabel, outcomeText, refusalText, specialLine, triesLine } from './clawText.ts';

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
const RING_COLOR: Record<Rank, 'cream' | 'silver' | 'gold' | 'magenta'> = { common: 'cream', rare: 'silver', ultra_rare: 'gold', legendary: 'magenta' };
const tz = (): number => new Date().getTimezoneOffset();
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

interface Phase {
  name: 'down' | 'close' | 'up' | 'carry' | 'drop' | 'open';
  ms: number;
}

export function setupClaw3d(ui: HTMLElement, h: Claw3dHooks) {
  const { api, panels, toast, popups } = h;
  const shell = panelShell(ui, 'claw-panel', 'Tavern claw');
  const tries = el('div', 'catalog-sub claw-tries');
  const view = el('div', 'claw-view');
  const steps = el('div', 'claw-steps');
  const stepX = el('button', 'btn small claw-step', '1 Sideways');
  const stepZ = el('button', 'btn small claw-step', '2 Depth');
  stepX.type = stepZ.type = 'button';
  steps.append(stepX, stepZ);
  const slider = el('input', 'claw-slider');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '1000';
  slider.setAttribute('aria-label', 'Move the claw');
  const drop = el('button', 'btn claw-drop', 'DROP');
  drop.type = 'button';
  const result = el('div', 'claw-result');
  const prizeList = el('div', 'claw-prizes');
  const special = el('div', 'catalog-sub claw-special');
  const how = el('div', 'catalog-sub claw-how');
  shell.body.append(tries, view, steps, slider, drop, result, prizeList, special, how);
  attachItemTip(prizeList, ui);

  let v: ClawView | null = null;
  let aim = { x: 2.5, z: 1.5 };
  let step: 'x' | 'z' = 'x';
  let busy = false;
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
      const ring = new THREE.Mesh(new THREE.RingGeometry(p.grip * S - 0.012, p.grip * S, 40), new THREE.MeshBasicMaterial({ color: hex(RING_COLOR[p.rank]), transparent: true, opacity: p.helped ? 0.9 : 0.55, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.006;
      ring.name = 'ring';
      g.add(ring);
      g.position.set(p.x * S, 0, p.z * S);
      pile.add(g);
      prizeObjs.set(p.slot, g);
    }
  }

  const clawY = (): number => CASE_H - 0.15;
  function placeClaw(y = clawY()): void {
    claw.position.set(aim.x * S, y, aim.z * S);
    shadow.position.set(aim.x * S, 0.008, aim.z * S);
    guide.position.set(aim.x * S, y / 2, aim.z * S);
    guide.scale.y = Math.max(0.01, y);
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
    anim?.(performance.now());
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
    view.appendChild(c);
    // One drag on the view moves the claw on both axes (a tap during the motion skips it).
    let dragging = false;
    c.addEventListener('pointerdown', (e) => {
      if (busy) return skip();
      dragging = true;
      c.setPointerCapture(e.pointerId);
      aimFromPointer(e);
    });
    c.addEventListener('pointermove', (e) => {
      if (dragging && !busy) aimFromPointer(e);
    });
    const up = (): void => {
      dragging = false;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
  }

  /** Puts the claw over the floor point under the pointer. */
  function aimFromPointer(e: PointerEvent): void {
    const r = renderer!.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return;
    setAim(hit.x / S, hit.z / S);
  }

  function setAim(x: number, z: number): void {
    aim = { x: Math.max(0, Math.min(caseW, x)), z: Math.max(0, Math.min(caseD, z)) };
    syncSlider();
    placeClaw();
  }

  function syncSlider(): void {
    slider.value = String(Math.round(step === 'x' ? (aim.x / caseW) * 1000 : (aim.z / caseD) * 1000));
    stepX.classList.toggle('on', step === 'x');
    stepZ.classList.toggle('on', step === 'z');
    slider.setAttribute('aria-label', step === 'x' ? 'Move the claw sideways' : 'Move the claw in depth');
  }

  slider.addEventListener('input', () => {
    if (busy) return;
    const f = Number(slider.value) / 1000;
    if (step === 'x') setAim(f * caseW, aim.z);
    else setAim(aim.x, f * caseD);
  });
  // Releasing the sideways slider locks x and switches to depth (phone two-step aim).
  slider.addEventListener('change', () => {
    if (step === 'x') {
      step = 'z';
      syncSlider();
    }
  });
  stepX.addEventListener('click', () => {
    step = 'x';
    syncSlider();
  });
  stepZ.addEventListener('click', () => {
    step = 'z';
    syncSlider();
  });

  function drawUi(): void {
    if (!v) return;
    tries.textContent = triesLine(v);
    drop.textContent = dropLabel(v);
    drop.disabled = busy || (v.free <= 0 && v.tokens <= 0) || v.prizes.length === 0;
    prizeList.replaceChildren(
      ...v.prizes.map((p) => {
        const row = el('div', `claw-prize${p.helped ? ' helped' : ''}`);
        tipItem(row, p.id);
        row.append(rarityNameEl(getFurnitureType(p.id).name, p.rank), el('span', 'claw-grip', p.helped ? ' wider ring' : p.misses > 0 ? ` ${p.misses} miss` : ''));
        return row;
      }),
    );
    if (v.prizes.length === 0) prizeList.append(el('div', 'catalog-sub', 'The case is empty: a new pile comes tomorrow.'));
  }

  // ---- the try and its motion ----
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
    const floorY = target ? 0.3 : 0.26;
    const phases: Phase[] = [
      { name: 'down', ms: 750 },
      { name: 'close', ms: 320 },
      { name: 'up', ms: 700 },
      ...(won ? [{ name: 'carry', ms: 650 } as Phase, { name: 'drop', ms: 450 } as Phase] : []),
      { name: 'open', ms: 250 },
    ];
    const start = performance.now();
    const total = phases.reduce((a, p) => a + p.ms, 0);
    const from = target ? target.position.clone() : null;
    const chute = v ? new THREE.Vector3(v.chute.x * S, 0, v.chute.z * S) : new THREE.Vector3();
    const slideTo = o.kind === 'nudge' || o.kind === 'chute' ? new THREE.Vector3(o.to.x * S, 0, o.to.z * S) : null;
    let said = '';
    const sound = (name: string, f: () => void): void => {
      if (said.includes(`|${name}`)) return;
      said += `|${name}`;
      f();
    };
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
        const cx = aim.x * S;
        const cz = aim.z * S;
        if (p.name === 'down') {
          setOpen(1);
          placeClaw(clawY() + (floorY - clawY()) * k);
        } else if (p.name === 'close') {
          sound('close', () => audio3d.claw('close'));
          setOpen(1 - k);
          if (target && slideTo && from) {
            target.position.lerpVectors(from, slideTo, k);
            target.rotation.z = Math.sin(k * Math.PI) * 0.35;
            if (o.kind === 'chute') target.position.y = -0.3 * Math.max(0, k - 0.6) * 2.5;
            sound('almost', () => audio3d.claw(o.kind === 'chute' ? 'chute' : 'almost'));
          }
        } else if (p.name === 'up') {
          sound('up', () => audio3d.claw('up'));
          const y = floorY + (clawY() - floorY) * k;
          placeClaw(y);
          if (won && target) target.position.set(cx, y - 0.2, cz);
        } else if (p.name === 'carry' && target) {
          const x = cx + (chute.x - cx) * k;
          const z = cz + (chute.z - cz) * k;
          claw.position.set(x, clawY(), z);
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
    finish = done;
    kick();
  }

  async function refresh(): Promise<void> {
    const first = v === null;
    v = await api.getClaw(tz());
    if (first || caseW !== v.caseW || caseD !== v.caseD) buildCase(v.caseW, v.caseD);
    buildPile();
    setOpen(1);
    placeClaw();
    drawUi();
    special.textContent = specialLine(v);
  }

  async function dropNow(): Promise<void> {
    if (busy || !v) return;
    busy = true;
    drawUi();
    result.replaceChildren();
    const r = await api.playClaw(aim, tz());
    if ('refused' in r) {
      busy = false;
      toast(refusalText(r.refused));
      return refresh();
    }
    const gains: GainList = r.gains;
    reportMinigame('claw', r.prize ? 1 : 0); // L2c: a carnival booth may be listening (the claw's own rule is unchanged)
    play(r.outcome, () => {
      busy = false;
      v = r.view;
      showResult(r.outcome, r.prize, gains);
      buildPile();
      setOpen(1);
      placeClaw();
      drawUi();
    });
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

  drop.addEventListener('click', () => void dropNow());

  // PC: arrows move the claw, Space or Enter drops (only while this panel is open).
  window.addEventListener(
    'keydown',
    (e) => {
      if (panels.open !== 'claw') return;
      const stepK = e.shiftKey ? 0.02 : 0.1;
      let used = true;
      if (e.key === 'ArrowLeft') setAim(aim.x - stepK, aim.z);
      else if (e.key === 'ArrowRight') setAim(aim.x + stepK, aim.z);
      else if (e.key === 'ArrowUp') setAim(aim.x, aim.z - stepK);
      else if (e.key === 'ArrowDown') setAim(aim.x, aim.z + stepK);
      else if (e.key === ' ' || e.key === 'Enter') busy ? skip() : void dropNow();
      else used = false;
      if (used) {
        e.preventDefault();
        e.stopPropagation();
      }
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
      skip();
      cancelAnimationFrame(raf);
      raf = 0;
    },
  );

  return {
    /** Opens the close-up (the cabinet was tapped). */
    open(): void {
      void refresh().then(() => {
        step = 'x';
        syncSlider();
        panels.show('claw');
        kick();
      });
    },
  };
}
