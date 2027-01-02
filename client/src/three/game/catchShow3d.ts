// Catch showcase (owner 30 Nov; F2 22 Dec: THE CATCH IS ONE MOMENT): the fish flies in, the avatar holds it up over the head, side to the
// camera, and ONE card at the bottom says it all: the fish's picture in a rank frame, name, stars, size, the Book line and the cook line,
// with 'Cast again' big at the bottom and 'To tavern' small in the card's top corner, away from the reeling thumb. The buttons are dead
// until the thumb is up and quiet (pressGuard.ts); every other toast waits until the card is gone (toastHold.ts). A tap beside the card
// ends it and goes to the game. Rare and up: glow, sparks and a longer stay. One shared group, reused for every catch.

import { actionKey } from '../../ui/dom.ts';
import { calmControls } from '../core/calmControls.ts';
import { reducedMotion } from '../kit.ts';
import { freeHeldCopies, showHeld } from '../core/avatarXray3d.ts';
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, RANK_COLORS, RANK_NAMES, type MaterialId, type TrophyMoment, fishDrawLength, fishTrophyId, fishWeightG, formatWeight, getCatchType, paletteColor, readingMs, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { C as CHARM, withCharmDetail } from '../fx/charmGeo.ts';
import { STAR_RAMP, starParts } from '../fx/findCharms3d.ts';
import { fishCharmParts } from '../fx/fishCharms3d.ts';
import { CATCH_KEEPSAKES } from '../fx/catchKeepsakes.ts';
import { KEEPSAKE_SHAPES } from '../fx/keepsakeCharms3d.ts';
import { mergedFishMesh } from '../fx/fishShowMerge.ts';
import { evenSides, FISH_LONG, fishModel, loadFish } from '../fx/fishModels3d.ts';
import { starText } from '../outdoors/fishShowCatch3d.ts';
import { hintLine } from '../../ui/hintLine.ts';
import { furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { guardOver, heldNow, watchHeld } from '../../ui/pressGuard.ts';
import { holdToasts } from '../../ui/toastHold.ts';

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
  /** F2: one more small line (the three casts tally). */
  note?: string;
  /** F2: the card and the held fish wait this long (the fish is still in the air). */
  delayMs?: number;
  /** F2: the two ways on; absent = no such button. */
  again?: () => void;
  tavern?: () => void;
  /** RARE FINDS (29 Dec): the one treasure of the water instead of a fish: its name and its own line. The card, the light and the stay are its own. */
  treasure?: { name: string; line: string };
  /** THE WALL TROPHY (30 Dec): a fish of nearly its full length; `won` = its trophy is in the bag now. */
  trophy?: TrophyMoment;
  /** F2: the fish is in the hands (true) / the card closed (false). */
  held?: (on: boolean) => void;
}
/** F2: the buttons listen this long after the thumb is up ('Cast again'; 'To tavern' leaves the place, so it waits longer). */
export const AGAIN_GUARD_MS = 400;
export const TAVERN_GUARD_MS = 700;

const SPARKS = 14;
/** FISHING 10 Dec (rare things must look rare): sparks and stay per rank; rare gets a small burst, ultra rare a full one, legendary the banner too. */
const RANK_SPARKS: Record<Rank, number> = { common: 0, rare: 6, ultra_rare: 12, legendary: SPARKS };
/** F2: the card has buttons, so it stays long enough to read and choose; a tap beside it ends it at once. */
export const RANK_MS: Record<Rank, number> = { common: 6000, rare: 7500, ultra_rare: 9500, legendary: 12000 };

const pal = (n: string | undefined, fallback: PaletteName): PaletteName => (n && PALETTE_NAMES.includes(n as PaletteName) ? (n as PaletteName) : fallback);

/** One fish, everywhere the same: held up, leaping, on the catch wall, in the tank (fx/fishModels3d.ts). Head to -x, lying in the xy plane. Its
 *  file is asked for here too. A non-fish catch uses its own keepsake model. */
export function buildFish3d(id: string, colors: readonly string[]): THREE.Group {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const own = fishModel(id);
  if (own) {
    inner.add(new THREE.Mesh(own.geo, own.mat));
    inner.rotation.z = -0.12; // a little nose-up
    return g;
  }
  const find = CATCH_KEEPSAKES[id];
  if (!find && typeof document !== 'undefined') loadFish(id).catch(() => undefined);
  const fallback = { d: paletteColor(pal(colors[1], 'steel')), m: paletteColor(pal(colors[0], 'silver')), l: CHARM.cream };
  const { parts, roll } = withCharmDetail(find ? 0.3 : 0.5, () => {
    if (!find) return fishCharmParts(id, fallback);
    const shape = KEEPSAKE_SHAPES[find[0]]!;
    return { parts: shape.parts(find[1]), roll: shape.roll ?? 0 };
  });
  for (const p of parts) {
    if (!find) evenSides(p.geo, id);
    const m = new THREE.Mesh(p.geo, fishMat(p.c, p.flat ?? false, p.geo.hasAttribute('color')));
    if (p.p) m.position.set(...p.p);
    if (p.r) m.rotation.set(...p.r);
    if (p.s) m.scale.set(...p.s);
    m.userData.ownShape = true; // a model's shape is shared, this one is not
    inner.add(m);
  }
  if (find) {
    inner.rotation.z = roll;
    const model = mergedFishMesh(g)!;
    freeFish(g);
    g.clear();
    const geo = model.geometry.center();
    const size = geo.boundingBox!.getSize(new THREE.Vector3());
    model.scale.setScalar(FISH_LONG / Math.max(size.x, size.y, size.z));
    model.userData.ownShape = true;
    g.add(model);
    return g;
  }
  inner.rotation.z = roll * 0.5; // a little nose-up, like the icon
  inner.scale.setScalar(0.72); // the charm is about 2 units long; the old showcase fish was about 1.4
  return g;
}
/** THE DROWNED STAR in the hands: the parts of its icon with a light of their own. */
export function buildStar3d(): THREE.Group {
  const g = new THREE.Group();
  for (const p of starParts(STAR_RAMP)) {
    const coral = p.c === STAR_RAMP.a;
    const m = new THREE.Mesh(p.geo, new THREE.MeshStandardMaterial({ color: p.c, emissive: p.c, emissiveIntensity: coral ? 0.12 : 0.55, roughness: 0.35, flatShading: p.flat ?? false }));
    if (p.p) m.position.set(...p.p);
    if (p.r) m.rotation.set(...p.r);
    m.userData.ownShape = m.userData.ownPaint = true;
    g.add(m);
  }
  return g;
}
/** A soft pillar of sea light: bright in the middle, nothing at its sides and top. */
function lightShaft(): THREE.Sprite {
  const [w, h] = [64, 128];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const px = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = Math.abs((x + 0.5) / w - 0.5) * 2;
    const v = (y + 0.5) / h;
    const side = (1 - u) ** 1.1;
    const core = Math.max(0, 1 - u * 3);
    const i = (y * w + x) * 4;
    px.data[i] = 20 + core * 210;
    px.data[i + 1] = 190 + core * 62;
    px.data[i + 2] = 245 + core * 10;
    px.data[i + 3] = 235 * side * Math.min(1, v * 2.5) * Math.min(1, (1 - v) * 6);
  }
  g.putImageData(px, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
  s.scale.set(3.4, 7, 1);
  return s;
}
/** Frees the shapes a fish made for itself; those of a loaded model belong to every fish of its kind. */
export function freeFish(fish: THREE.Object3D): void {
  fish.traverse((o) => {
    if (o.userData.ownShape) (o as THREE.Mesh).geometry.dispose();
    if (o.userData.ownPaint) ((o as THREE.Mesh).material as THREE.Material).dispose();
  });
}
const fishMats = new Map<string, THREE.Material>();
function fishMat(c: string, flat: boolean, vertexColors: boolean): THREE.Material {
  const k = `${c}|${flat}|${vertexColors}`;
  let m = fishMats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0, flatShading: flat, vertexColors });
    fishMats.set(k, m);
  }
  return m;
}

/** 30 DEC (owner: a heavier fish must really look bigger): how long a catch is in the hands (cells), by its weight: a minnow fits the fist, the heaviest is
 *  longer than the doll is tall. The same length in the leap out of the water. */
export const HELD_LONG = { min: 0.4, max: 2.5 } as const;
export const heldLong = (id: string, cm: number | null): number => fishDrawLength(id, cm ?? 20, HELD_LONG);
/** The held fish's scale (its model is FISH_LONG long). */
export const heldScale = (id: string, cm: number | null): number => heldLong(id, cm) / FISH_LONG;
/** 24 DEC (sheet visposes): a fish up to this long hangs by its mouth from one hand, held up beside the head; a longer one lies on both hands over it. */
export const HANG_LONG = 0.95;
export const hangs = (id: string, cm: number | null): boolean => cm !== null && heldLong(id, cm) <= HANG_LONG;

export function setupCatchShow3d(h: { scene: THREE.Object3D; ui: HTMLElement; anchor: () => THREE.Vector3; /** The top of the avatar's head (world y). */ headTop: () => number; /** The hand that holds a small fish up (world). */ hand: () => THREE.Vector3 }) {
  const root = new THREE.Group();
  root.visible = false;
  h.scene.add(root);
  const sparkGeo = new THREE.OctahedronGeometry(0.07);
  const sparks: THREE.Mesh[] = [];
  let fishObj: THREE.Group | null = null;
  /** The fish hangs from one hand, and where its mouth is (along its own length). */
  let hung = false;
  /** How long it is in the hands (cells). */
  let long = 0;
  /** The treasure's shaft of light (null = no treasure). */
  let shaft: THREE.Sprite | null = null;
  let mouthAt = 0;
  let card: HTMLElement | null = null;
  let age = 0;
  let life = 0;
  let burst = 0;
  let burstAt = 0;
  let sparkMat: THREE.MeshBasicMaterial | null = null;
  let now: CatchInfo | null = null;
  /** The buttons still asleep, with their quiet time; and when the card came up (performance.now()). */
  let asleep: { b: HTMLButtonElement; quietMs: number }[] = [];
  let upAt = 0;
  /** Where the angler stood then: walking off (keys, stick, any place) ends the moment. */
  const stood = new THREE.Vector3();
  const holder = {};
  watchHeld();

  const clear = (): void => {
    if (fishObj) {
      root.remove(fishObj);
      freeHeldCopies(fishObj);
      freeFish(fishObj);
      fishObj = null;
    }
    if (shaft) {
      root.remove(shaft);
      shaft.material.map?.dispose();
      shaft.material.dispose();
      shaft = null;
    }
    for (const s of sparks) root.remove(s);
    sparks.length = 0;
    sparkMat?.dispose();
    sparkMat = null;
    card?.remove();
    card = null;
    asleep = [];
    root.visible = false;
    life = 0;
    h.ui.classList.remove('catch-on');
    holdToasts(holder, false);
    const was = now;
    now = null;
    was?.held?.(false);
  };

  // A tap beside the card ends it and stays a game tap (cast there, walk there); on the card only its buttons act.
  const onTap = (e: Event): void => {
    if (life <= 0 || age <= AGAIN_GUARD_MS || (e.target instanceof Element && card?.contains(e.target))) return;
    life = Math.min(life, age + 250);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (card && life > 0) {
      const key = e.key.toLowerCase();
      const button = key === 'r' || key === 'h' ? card.querySelector<HTMLButtonElement>(key === 'r' ? '.catch-again' : '.catch-tavern') : null;
      if (button && actionKey(e, key, button)) button.click();
    }
    if (life > 0 && age > 0 && e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      life = Math.min(life, age + 250);
    }
  };
  window.addEventListener('pointerdown', onTap, { capture: true, passive: true });
  window.addEventListener('keydown', onKey);

  const line = (cls: string, words: string): HTMLElement => {
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = words;
    return el;
  };
  const button = (cls: string, words: string, quietMs: number, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${cls} toast-wait`;
    b.textContent = words;
    b.title = words + (b.classList.contains('catch-again') ? ' [R]' : ' [H]');
    b.setAttribute('aria-disabled', 'true');
    let pressOk = false;
    const awake = (): boolean => !asleep.some((x) => x.b === b);
    b.addEventListener('pointerdown', () => (pressOk = awake()));
    b.addEventListener('click', (e) => {
      if (!awake() || (!pressOk && e.detail !== 0)) return; // detail 0 = the keyboard
      clear();
      run();
    });
    asleep.push({ b, quietMs });
    return b;
  };
  /** The card and the fish come up (after the leap). */
  const reveal = (): void => {
    if (!now || !card) return;
    root.visible = true;
    h.ui.appendChild(card);
    upAt = performance.now();
    stood.copy(h.anchor());
    now.held?.(true);
  };

  return {
    /** A catch is on show or on its way to the hands. */
    get busy(): boolean {
      return life > 0;
    },
    /** The fish is held over the head (the view needs more room there). */
    get overHead(): boolean {
      return !hung;
    },
    /** How long the held fish is (cells; 0 = none). */
    get long(): number {
      return life > 0 ? long : 0;
    },
    /** Still the reeling thumb's moment: presses do nothing yet. */
    get quiet(): boolean {
      return life > 0 && age < AGAIN_GUARD_MS;
    },
    /** Ends the card at once (a new cast, a walk away). */
    close(): void {
      if (life > 0) clear();
    },
    show(c: CatchInfo): (recipe: string, lead?: string) => void {
      clear();
      hung = false;
      long = 0;
      now = c;
      const type = c.treasure ? { kind: 'thing', name: c.treasure.name, line: c.treasure.line, icon: { colors: [] as string[] } } : getCatchType(c.id);
      const big = c.rank === 'legendary';
      const rankHex = PALETTE[RANK_COLORS[c.rank]] ?? '#ffffff';
      // Finds keep their own proportions and fit between the raised hands, regardless of fish weights.
      if (!c.treasure) {
        fishObj = buildFish3d(c.id, type.icon.colors);
        long = type.kind === 'fish' ? heldLong(c.id, c.cm) : 0.72;
        const k = long / FISH_LONG;
        hung = hangs(c.id, c.cm);
        mouthAt = new THREE.Box3().setFromObject(fishObj).min.x * k - 0.08; // only its lips in the fist: the head shows
        fishObj.scale.setScalar(k);
        root.add(fishObj);
        showHeld(fishObj);
      }
      if (c.treasure) {
        fishObj = buildStar3d();
        fishObj.scale.setScalar(0.5);
        root.add(fishObj);
        showHeld(fishObj);
        shaft = lightShaft();
        root.add(shaft);
      }
      const nSparks = reducedMotion() ? 0 : c.trophy ? SPARKS : RANK_SPARKS[c.rank];
      if (nSparks > 0) {
        sparkMat = new THREE.MeshBasicMaterial({ color: c.trophy ? '#fee761' : rankHex });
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
      el.className = `ui-panel catch-show rk-card-${c.rank}${big ? ' big' : ''}${c.record ? ' record' : ''}${c.treasure ? ' treasure' : ''}${c.trophy ? ' trophy' : ''}`;
      el.style.setProperty('--rank-color', rankHex);
      el.setAttribute('role', 'status');
      const pic = document.createElement('div');
      pic.className = 'catch-pic';
      const img = document.createElement('img');
      img.src = materialIconUrl(c.id as MaterialId, c.rank);
      img.alt = '';
      pic.append(img);
      if (c.trophy?.won) {
        // Its trophy comes in over the fish's picture: what you won, before you read it.
        const board = document.createElement('img');
        board.className = 'catch-trophy';
        board.src = furnitureIconUrl(fishTrophyId(c.id));
        board.alt = '';
        pic.append(board);
      }
      const words = document.createElement('div');
      words.className = 'catch-words';
      const st = line('catch-stats', [c.cm !== null ? (c.trophy ? `${c.cm} / ${c.trophy.maxCm} cm` : `${c.cm} cm`) : '', w !== null ? formatWeight(w).replace(' ', '\u00a0') : ''].filter(Boolean).join(' · '));
      if (c.stars && c.stars > 0) {
        // D14: size stars (outdoors/fishShowCatch3d.ts starText).
        const sr = document.createElement('span');
        sr.className = 'catch-stars';
        sr.textContent = `${starText(c.stars)} `;
        sr.setAttribute('aria-label', `${c.stars} of 3 stars for size`);
        st.prepend(sr);
      }
      words.append(line('catch-rank', c.trophy ? (c.trophy.perfect ? 'PERFECT SIZE!' : 'TROPHY CATCH!') : `${c.treasure ? 'ONE IN A THOUSAND!' : big ? 'LEGENDARY!' : RANK_NAMES[c.rank]}${c.recordKind === 'first' ? ' - first catch!' : c.record ? ' - new record!' : ''}`), line('catch-name', type.name));
      if (st.textContent) words.append(st);
      el.append(pic, words);
      if (c.tavern) el.append(button('catch-tavern', 'To tavern', TAVERN_GUARD_MS, c.tavern));
      const more = document.createElement('div');
      more.className = 'catch-more';
      if (c.trophy) more.append(line('catch-extra catch-won', c.trophy.won ? 'A new trophy for your wall! It is in your bag.' : c.record ? 'The trophy on your wall grows with it.' : 'As good as they get.'));
      if (c.badge) more.append(line('catch-weekly', c.badge));
      // MI-12: a fished-up thing's own line (fish.json `line`: the message bottle's note, the rusty key), at reading pace.
      const said = type.line ?? null;
      if (said) more.append(line('catch-extra catch-line', said));
      if (c.extra) more.append(line('catch-extra', c.extra));
      if (c.note) more.append(line('catch-extra catch-line', c.note));
      el.append(more);
      if (c.again) el.append(button('primary catch-again', 'Cast again', AGAIN_GUARD_MS, c.again));
      card = el;
      h.ui.classList.add('catch-on');
      holdToasts(holder, true);
      age = -(c.delayMs ?? 0);
      life = calmControls() ? Infinity : Math.max(RANK_MS[c.rank] + (said ? readingMs(said) : 0), c.holdMs ?? 0);
      burst = nSparks > 0 ? 1 : 0;
      burstAt = 0;
      if (age >= 0) reveal();
      // Inventory arrives after the catch. Never attach the line to a later catch.
      return (recipe, lead = 'Cook now: ') => {
        if (card !== el || age >= life - 250) return;
        // LOOK 21 DEC: the 'Almost' line takes the shared pointer-line form; 'Cook now' stays the green supper line.
        if (lead.startsWith('Almost')) more.append(hintLine(lead + recipe));
        else more.append(line('catch-supper', lead + recipe));
      };
    },
    update(dtMs: number, t: number, yaw = 0): void {
      if (life <= 0) return;
      const waited = age < 0;
      age += dtMs;
      if (age >= life) return clear();
      if (age < 0) return;
      if (waited) reveal();
      if (asleep.length > 0) {
        const at = performance.now();
        asleep = asleep.filter(({ b, quietMs }) => {
          if (!guardOver(heldNow(), upAt, at, quietMs)) return true;
          b.classList.remove('toast-wait');
          b.removeAttribute('aria-disabled');
          return false;
        });
      }
      const still = reducedMotion();
      const k = still ? 1 : Math.min(1, age / 220);
      const p = h.anchor();
      if (Math.hypot(p.x - stood.x, p.z - stood.z) > 0.4) return clear();
      root.position.set(p.x, h.headTop() + 0.5 + (still ? 0 : Math.sin(t * 2) * 0.03) - (1 - k) * 0.25, p.z);
      if (fishObj && hung) {
        // From the hand by its mouth, head up, side to the camera; it swings out and comes to rest.
        root.position.copy(h.hand());
        const swing = still ? 0 : 0.5 * Math.exp(-age / 420) * Math.sin(age / 85) + Math.sin(t * 2.2) * 0.05;
        if (now?.id === 'big_tipper') {
          fishObj.rotation.set(0, yaw, swing - Math.PI / 2);
          fishObj.position.set(-mouthAt * Math.sin(swing) * Math.cos(yaw), mouthAt * Math.cos(swing), mouthAt * Math.sin(swing) * Math.sin(yaw));
        } else {
          // Tip the flank towards the elevated camera. Pivot at the lip even when the camera turns.
          fishObj.rotation.set(-0.26, yaw, swing - Math.PI / 2, 'YXZ');
          fishObj.position.set(-mouthAt, 0, 0).applyQuaternion(fishObj.quaternion);
        }
      } else if (fishObj && now?.treasure) {
        // It turns slowly and breathes; the light round it comes in at once and stays.
        fishObj.rotation.y = yaw + (still ? 0 : Math.sin(t * 0.9) * 0.6);
        fishObj.scale.setScalar(0.5 * (still ? 1 : k * (1 + Math.sin(t * 2.4) * 0.05)));
        // Behind the doll as the camera sees it.
        if (shaft) shaft.position.set(-Math.sin(yaw) * 0.9, 2.6, -Math.cos(yaw) * 0.9);
        if (shaft) shaft.material.opacity = k * (still ? 1 : 0.8 + Math.sin(t * 2.4) * 0.2) * Math.min(1, (life - age) / 600);
      } else if (fishObj) {
        // Show both the rounded back and the markings. Keep bottles and other finds upright.
        fishObj.rotation.set(now?.cm == null || now.id === 'big_tipper' ? 0 : -0.42, yaw + (still ? 0 : Math.sin(t * 1.6) * 0.35),
          still ? 0 : Math.sin(t * 3) * 0.08, 'YXZ');
      }
      if (!still && (now?.treasure || now?.trophy) && burst === 0 && age % 1400 < dtMs) {
        burst = 1; // sparks again and again while it is held up
        burstAt = age;
      }
      if (still && burst > 0) {
        burst = 0;
        for (const s of sparks) s.visible = false;
      }
      if (burst > 0) {
        burst = Math.max(0, 1 - (age - burstAt) / 900);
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
      window.removeEventListener('keydown', onKey);
      sparkGeo.dispose();
      h.scene.remove(root);
    },
  };
}
export type CatchShow3d = ReturnType<typeof setupCatchShow3d>;
