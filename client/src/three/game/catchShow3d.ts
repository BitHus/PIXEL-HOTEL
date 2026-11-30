// Catch showcase (owner 30 Nov): a banked fish is held up above the avatar as a small chunky 3D model,
// spinning slowly, with a card (name in the rank style, length, weight, rank). Never blocks input
// (the card ignores the pointer; any tap just ends it early). Ultra rare and legendary get a sparkle
// burst and stay longer. One shared group, reused for every catch.

import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, RANK_COLORS, RANK_NAMES, fishWeightG, formatWeight, getCatchType, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { ball, box } from '../kit.ts';
import './catchShow3d.css';

export interface CatchInfo {
  id: string;
  rank: Rank;
  cm: number | null;
  record?: boolean;
  /** 'first' = first catch of the species, 'record' = a new best (the card says which). */
  recordKind?: 'first' | 'record';
}

const SHOW_MS = 2500;
const BIG_MS = 4000;
const SPARKS = 14;

const pal = (n: string | undefined, fallback: PaletteName): PaletteName => (n && PALETTE_NAMES.includes(n as PaletteName) ? (n as PaletteName) : fallback);

/** A simple original chunky fish: rounded body, tail, fins, eye. Faces +x. */
export function buildFish3d(colors: readonly string[], cm: number | null): THREE.Group {
  const g = new THREE.Group();
  const a = pal(colors[0], 'silver');
  const b = pal(colors[1], 'white');
  // Long fish (eel, sturgeon) are slimmer, the rest chunkier.
  const slim = cm !== null && cm > 90 ? 0.6 : 1;
  const body = ball(g, 0.5, a, 0, 0, 0, 1);
  body.scale.set(1.35, 0.8 * slim + 0.1, 0.55);
  const belly = ball(g, 0.4, b, 0.05, -0.1, 0, 1);
  belly.scale.set(1.3, 0.55 * slim + 0.1, 0.5);
  const tail = box(g, 0.1, 0.55, 0.08, a, -0.78, -0.27, 0, 0.03);
  tail.rotation.z = 0.35;
  box(g, 0.32, 0.22, 0.06, b, -0.05, 0.28 * slim, 0, 0.03);
  box(g, 0.22, 0.14, 0.05, b, 0.1, -0.35, 0.3, 0.03);
  box(g, 0.22, 0.14, 0.05, b, 0.1, -0.35, -0.3, 0.03);
  for (const z of [0.2, -0.2]) ball(g, 0.07, 'ink', 0.52, 0.1, z, 0);
  return g;
}

export function setupCatchShow3d(h: { scene: THREE.Object3D; ui: HTMLElement; anchor: () => THREE.Vector3 }) {
  const root = new THREE.Group();
  root.visible = false;
  h.scene.add(root);
  const sparkGeo = new THREE.OctahedronGeometry(0.07);
  const sparks: THREE.Mesh[] = [];
  let fishObj: THREE.Group | null = null;
  let card: HTMLElement | null = null;
  let age = 0;
  let life = 0;
  let burst = 0;
  let sparkMat: THREE.MeshBasicMaterial | null = null;

  const clear = (): void => {
    if (fishObj) {
      root.remove(fishObj);
      fishObj.traverse((o) => {
        if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
      });
      fishObj = null;
    }
    for (const s of sparks) root.remove(s);
    sparks.length = 0;
    sparkMat?.dispose();
    sparkMat = null;
    card?.remove();
    card = null;
    root.visible = false;
    life = 0;
  };

  const onTap = (): void => {
    if (life > 0 && age > 400) age = Math.max(age, life - 250);
  };
  window.addEventListener('pointerdown', onTap, { capture: true, passive: true });

  return {
    show(c: CatchInfo): void {
      clear();
      const type = getCatchType(c.id);
      const big = c.rank === 'legendary';
      const rankHex = PALETTE[RANK_COLORS[c.rank]] ?? '#ffffff';
      fishObj = buildFish3d(type.icon.colors, c.cm);
      const len = c.cm ?? type.minCm ?? 20;
      const sc = Math.max(0.45, Math.min(1.1, 0.4 + len / 150)) * (big ? 1.15 : 1);
      fishObj.scale.setScalar(sc);
      root.add(fishObj);
      if (big) {
        sparkMat = new THREE.MeshBasicMaterial({ color: rankHex });
        for (let i = 0; i < SPARKS; i++) {
          const s = new THREE.Mesh(sparkGeo, sparkMat);
          s.userData.a = (i / SPARKS) * Math.PI * 2;
          s.userData.v = 1.2 + (i % 3) * 0.5;
          sparks.push(s);
          root.add(s);
        }
      }
      const w = c.cm !== null ? fishWeightG(c.id, c.cm) : null;
      const el = document.createElement('div');
      el.className = `catch-show${big ? ' big' : ''}`;
      el.style.setProperty('--rank-color', rankHex);
      const rk = document.createElement('div');
      rk.className = `catch-rank rk-${c.rank}`;
      rk.textContent = `${RANK_NAMES[c.rank]}${c.recordKind === 'first' ? ' - first catch!' : c.record ? ' - new record!' : ''}`;
      const nm = document.createElement('div');
      nm.className = `catch-name rk-${c.rank}`;
      nm.textContent = type.name;
      const st = document.createElement('div');
      st.className = 'catch-stats';
      st.textContent = [c.cm !== null ? `${c.cm} cm` : '', w !== null ? formatWeight(w) : ''].filter(Boolean).join(' · ');
      if (big) {
        const bn = document.createElement('div');
        bn.className = 'catch-banner';
        bn.textContent = 'LEGENDARY!';
        el.append(bn);
      }
      el.append(rk, nm, st);
      h.ui.appendChild(el);
      card = el;
      age = 0;
      life = big ? BIG_MS : SHOW_MS;
      burst = big ? 1 : 0;
      root.visible = true;
    },
    update(dtMs: number, t: number): void {
      if (life <= 0) return;
      age += dtMs;
      if (age >= life) return clear();
      const k = Math.min(1, age / 300);
      const p = h.anchor();
      root.position.set(p.x, p.y + 2.9 + Math.sin(t * 2) * 0.05 - (1 - k) * 0.8, p.z);
      if (fishObj) {
        fishObj.rotation.y = t * 1.1;
        fishObj.rotation.z = Math.sin(t * 3) * 0.1;
      }
      if (burst > 0) {
        burst = Math.max(0, 1 - age / 900);
        for (const s of sparks) {
          const r = (1 - burst) * s.userData.v * 1.3;
          s.position.set(Math.cos(s.userData.a) * r, Math.sin(s.userData.a * 2 + t) * 0.3 + (1 - burst) * 0.5, Math.sin(s.userData.a) * r);
          s.scale.setScalar(Math.max(0.01, burst));
          s.rotation.y = t * 5;
        }
      }
      if (card && age > life - 250) card.classList.add('out');
    },
    dispose(): void {
      clear();
      window.removeEventListener('pointerdown', onTap, true);
      sparkGeo.dispose();
      h.scene.remove(root);
    },
  };
}
export type CatchShow3d = ReturnType<typeof setupCatchShow3d>;
