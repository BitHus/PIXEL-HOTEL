// Catch showcase (owner 30 Nov): a banked fish is held up above the avatar as a small chunky 3D model,
// spinning slowly, with a card (name in the rank style, length, weight, rank). Never blocks input
// (the card ignores the pointer; any tap just ends it early). Ultra rare and legendary get a sparkle
// burst and stay longer. One shared group, reused for every catch.

import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, RANK_COLORS, RANK_NAMES, fishWeightG, formatWeight, getCatchType, paletteColor, readingMs, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { C as CHARM, withCharmDetail } from '../fx/charmGeo.ts';
import { fishCharmParts } from '../fx/fishCharms3d.ts';
import { starText } from '../outdoors/fishShowCatch3d.ts';
import { hintLine } from '../../ui/hintLine.ts';
import './catchShow3d.css';

export interface CatchInfo {
  id: string;
  rank: Rank;
  cm: number | null;
  record?: boolean;
  /** 'first' = first catch of the species, 'record' = a new best (the card says which). */
  recordKind?: 'first' | 'record';
  /** FISHING 10 Dec: one more line under the size (the old best a record beat, the Book tally of a first catch). */
  extra?: string;
  badge?: string;
  /** D14: size stars (1..3, only on this card; 0 or missing = none). */
  stars?: number;
  /** D14: how long the card and the held-up fish stay at least (ms; the avatar holds it up that long). */
  holdMs?: number;
}

const SHOW_MS = 2500;
const BIG_MS = 4000;
const SPARKS = 14;
/** FISHING 10 Dec (rare things must look rare): sparks and stay per rank; rare gets a small burst, ultra rare a full one, legendary the banner too. */
const RANK_SPARKS: Record<Rank, number> = { common: 0, rare: 6, ultra_rare: 12, legendary: SPARKS };
const RANK_MS: Record<Rank, number> = { common: SHOW_MS, rare: 3000, ultra_rare: 3600, legendary: BIG_MS };

const pal = (n: string | undefined, fallback: PaletteName): PaletteName => (n && PALETTE_NAMES.includes(n as PaletteName) ? (n as PaletteName) : fallback);

/** FISH ICONS R1 (SAME-MODEL RULE): the held-up fish is built from the SAME charm parts as its bag icon (fx/fishCharms3d.ts), at half
 *  the segment count; a non-fish catch (boot, shell) keeps a fish silhouette in its own icon colours. Head to -x, lying in the xy plane. */
export function buildFish3d(id: string, colors: readonly string[]): THREE.Group {
  const g = new THREE.Group();
  const fallback = { d: paletteColor(pal(colors[1], 'steel')), m: paletteColor(pal(colors[0], 'silver')), l: CHARM.cream };
  const { parts, roll } = withCharmDetail(0.5, () => fishCharmParts(id, fallback));
  const inner = new THREE.Group();
  for (const p of parts) {
    const m = new THREE.Mesh(p.geo, fishMat(p.c, p.flat ?? false));
    if (p.p) m.position.set(...p.p);
    if (p.r) m.rotation.set(...p.r);
    if (p.s) m.scale.set(...p.s);
    inner.add(m);
  }
  inner.rotation.z = roll * 0.5; // a little nose-up, like the icon
  inner.scale.setScalar(0.72); // the charm is about 2 units long; the old showcase fish was about 1.4
  g.add(inner);
  return g;
}
const fishMats = new Map<string, THREE.Material>();
function fishMat(c: string, flat: boolean): THREE.Material {
  const k = `${c}|${flat}`;
  let m = fishMats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0, flatShading: flat });
    fishMats.set(k, m);
  }
  return m;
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
    show(c: CatchInfo): (recipe: string, lead?: string) => void {
      clear();
      const type = getCatchType(c.id);
      const big = c.rank === 'legendary';
      const rankHex = PALETTE[RANK_COLORS[c.rank]] ?? '#ffffff';
      fishObj = buildFish3d(c.id, type.icon.colors);
      const len = c.cm ?? type.minCm ?? 20;
      const sc = Math.max(0.45, Math.min(1.1, 0.4 + len / 150)) * (big ? 1.15 : 1);
      fishObj.scale.setScalar(sc);
      root.add(fishObj);
      const nSparks = RANK_SPARKS[c.rank];
      if (nSparks > 0) {
        sparkMat = new THREE.MeshBasicMaterial({ color: rankHex });
        for (let i = 0; i < nSparks; i++) {
          const s = new THREE.Mesh(sparkGeo, sparkMat);
          s.userData.a = (i / nSparks) * Math.PI * 2;
          s.userData.v = 1.2 + (i % 3) * 0.5;
          sparks.push(s);
          root.add(s);
        }
      }
      const w = c.cm !== null ? fishWeightG(c.id, c.cm) : null;
      const el = document.createElement('div');
      el.className = `catch-show rk-card-${c.rank}${big ? ' big' : ''}${c.record ? ' record' : ''}`;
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
      if (c.stars && c.stars > 0) {
        // D14: size stars (outdoors/fishShowCatch3d.ts starText), in the rank colour.
        const sr = document.createElement('span');
        sr.className = 'catch-stars';
        sr.style.color = rankHex;
        sr.textContent = `${starText(c.stars)} `;
        sr.setAttribute('aria-label', `${c.stars} of 3 stars for size`);
        st.prepend(sr);
      }
      if (big) {
        const bn = document.createElement('div');
        bn.className = 'catch-banner';
        bn.textContent = 'LEGENDARY!';
        el.append(bn);
      }
      if (c.badge) {
        const label = document.createElement('div');
        label.className = 'catch-weekly';
        label.textContent = c.badge;
        el.append(label);
      }
      el.append(rk, nm, st);
      // MI-12: a fished-up thing's own line (fish.json `line`: the message bottle's note, the rusty key), at reading pace.
      const said = type.line ?? null;
      if (said) {
        const ln = document.createElement('div');
        ln.className = 'catch-extra catch-line';
        ln.textContent = said;
        el.append(ln);
      }
      if (c.extra) {
        const ex = document.createElement('div');
        ex.className = 'catch-extra';
        ex.textContent = c.extra;
        el.append(ex);
      }
      h.ui.appendChild(el);
      card = el;
      age = 0;
      life = Math.max(RANK_MS[c.rank] + (c.extra ? 600 : 0) + (said ? readingMs(said) : 0), c.holdMs ?? 0);
      burst = nSparks > 0 ? 1 : 0;
      root.visible = true;
      // Inventory arrives after the catch. Never attach the line to a later catch.
      return (recipe, lead = 'Cook now: ') => {
        if (card !== el || age >= life - 250) return;
        // LOOK 21 DEC: the 'Almost' line takes the shared pointer-line form; 'Cook now' stays the green supper line.
        if (lead.startsWith('Almost')) {
          el.append(hintLine(lead + recipe));
        } else {
          const supper = document.createElement('div');
          supper.className = 'catch-supper';
          supper.textContent = lead + recipe;
          el.append(supper);
        }
        life += 650;
      };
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
