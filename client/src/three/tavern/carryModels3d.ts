// 3D CARRY MODELS (artist, 3 Dec; ROADMAP NEXT 6): the mugs, plates and the waiter's tray in the chunky style (docs/ART-FURNITURE-3D.md CH1-CH8).
// A drink gets a vessel by its family (tankard for ale / beer / stout / porter, a clay stein for cider, a brass goblet for wine and mead,
// a round flask for the bottled tonics), the drink's colour on top and a foam cap that leaves the colour showing; aged / vintage / reserve
// add a brass band (vintage and reserve a brass lip too). A dish gets a bowl (soup colour, chunks, a steam wisp) or a plate with its shape
// (pie, skewers, fish, roast lumps, else a heap). Everything that is the drink or the food (and its steam) is marked `contents`, so an empty
// leftover hides just that (setCarryEmpty). Sizes: a tankard ~0.25 high and 0.24 wide (CH6 1.3x), a plate 0.4 wide, the tray 0.8 x 0.56.
import * as THREE from 'three';
import { getDrinkType, getMaterialType, isDrinkId, isMaterialId, isPaletteName, paletteColor, type MaterialId, type PaletteName } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { mat, matLook } from '../kit.ts';

export type DrinkVessel = 'tankard' | 'stein' | 'goblet' | 'flask';
export type DishShape = 'bowl' | 'pie' | 'skewer' | 'fish' | 'roast' | 'heap';

/** The vessel of a drink: the bottle icon = a flask; else by its name (cider = stein, wine / mead = goblet, the rest = tankard). */
export function drinkVessel(id: MaterialId): DrinkVessel {
  if (!isMaterialId(id)) return 'tankard';
  const m = getMaterialType(id);
  if (m.icon.shape === 'bottle') return 'flask';
  const name = m.name.toLowerCase();
  if (name.includes('cider')) return 'stein';
  if (name.includes('wine') || name.includes('mead')) return 'goblet';
  return 'tankard';
}

/** The dish shape: the bowl icon = a bowl; on a plate by its name (pie / tart, skewer, perch / fish / eel is a pie, roast / roots / turnip). */
export function dishShape(id: MaterialId): DishShape {
  if (!isMaterialId(id)) return 'heap';
  const m = getMaterialType(id);
  if (m.icon.shape === 'bowl') return 'bowl';
  const name = m.name.toLowerCase();
  if (name.includes('pie') || name.includes('tart')) return 'pie';
  if (name.includes('skewer')) return 'skewer';
  if (name.includes('perch') || name.includes('fish')) return 'fish';
  if (name.includes('roast') || name.includes('root') || name.includes('turnip')) return 'roast';
  return 'heap';
}

/** The ripening tier of a drink ('' for a plain one). */
export function drinkTier(id: MaterialId): string {
  if (!isDrinkId(id)) return '';
  try {
    return getDrinkType(id).tier ?? '';
  } catch {
    return '';
  }
}

/** Where n (1..3) items sit on the tray (x, z in tray space): one in the middle, two side by side, three as a triangle (two back, one front). */
export function trayLayout(n: number): { x: number; z: number }[] {
  if (n <= 1) return [{ x: 0, z: 0 }];
  if (n === 2) return [{ x: -0.18, z: 0 }, { x: 0.18, z: 0 }];
  return [{ x: -0.21, z: -0.09 }, { x: 0.21, z: -0.09 }, { x: 0, z: 0.13 }];
}

/** The scale of an item on the tray (dishes a bit smaller, so three plates fit the 0.8 x 0.56 tray). */
export function trayScale(item: MaterialId): number {
  return isDrinkId(item) ? 1 : 0.8;
}

/** The top of the tray's deck (items stand here). */
export const TRAY_DECK_Y = 0.05;

// ---- small cached materials and part helpers ----
const own = new Map<string, THREE.Material>();
function solid(hex: string, rough = 0.6, glow = 0): THREE.Material {
  const key = `${hex}:${rough}:${glow}`;
  let m = own.get(key);
  if (!m) {
    const s = new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
    if (glow > 0) {
      s.emissive = new THREE.Color(hex);
      s.emissiveIntensity = glow;
    }
    m = s;
    own.set(key, m);
  }
  return m;
}
let steamMat: THREE.Material | null = null;
function steam(): THREE.Material {
  steamMat ??= new THREE.MeshBasicMaterial({ color: paletteColor('white'), transparent: true, opacity: 0.5, depthWrite: false });
  return steamMat;
}
const brass = (): THREE.Material => matLook('gold', { rough: 0.4, metal: 0.45 });
const pewter = (): THREE.Material => matLook('steel', { rough: 0.5, metal: 0.4 });
type C = PaletteName | THREE.Material;
const mm = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

function put(p: THREE.Object3D, geo: THREE.BufferGeometry, c: C, x: number, y: number, z: number, contents = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mm(c));
  mesh.position.set(x, y, z);
  mesh.castShadow = c !== steamMat;
  if (contents) mesh.userData.contents = true;
  p.add(mesh);
  return mesh;
}
/** A cylinder, y = its bottom. */
const cy = (p: THREE.Object3D, rt: number, rb: number, h: number, c: C, y: number, sides = 10, x = 0, z = 0, contents = false): THREE.Mesh =>
  put(p, new THREE.CylinderGeometry(rt, rb, h, sides), c, x, y + h / 2, z, contents);
/** A hoop band around a body (open ended: its caps would hide inside anyway). */
const hoop = (p: THREE.Object3D, r: number, h: number, c: C, y: number): THREE.Mesh => put(p, new THREE.CylinderGeometry(r, r, h, 10, 1, true), c, 0, y + h / 2, 0);
/** A smooth low ball centred at (x, y, z). */
const sp = (p: THREE.Object3D, r: number, c: C, x: number, y: number, z: number, contents = false, w = 8, h = 5): THREE.Mesh =>
  put(p, new THREE.SphereGeometry(r, w, h), c, x, y, z, contents);
/** A fat ring handle on the +x side, standing up (a mug handle). */
function handle(p: THREE.Object3D, x: number, y: number, r: number, t: number, c: C): void {
  const m = put(p, new THREE.TorusGeometry(r, t, 5, 8, Math.PI), c, x, y, 0);
  m.rotation.z = -Math.PI / 2;
}
/** A flat ring lying down (rims, bands). */
function ring(p: THREE.Object3D, r: number, t: number, c: C, y: number): void {
  const m = put(p, new THREE.TorusGeometry(r, t, 4, 12), c, 0, y, 0);
  m.rotation.x = Math.PI / 2;
}
/** A foam cap that leaves a crescent of the drink showing: two puffs toward the back-left (light from top-left), one small one. */
function foam(p: THREE.Object3D, r: number, y: number, c: PaletteName): void {
  sp(p, r * 0.62, c, -r * 0.28, y, -r * 0.22, true).scale.y = 0.55;
  sp(p, r * 0.48, c, r * 0.3, y + 0.004, -r * 0.3, true).scale.y = 0.55;
  sp(p, r * 0.3, c, -r * 0.05, y + 0.012, r * 0.32, true).scale.y = 0.6;
}
/** A soft wisp of steam above a hot dish (two puffs, see-through). */
function wisp(p: THREE.Object3D, y: number): void {
  sp(p, 0.045, steam(), -0.02, y, 0, true, 6, 4);
  sp(p, 0.032, steam(), 0.025, y + 0.07, -0.01, true, 6, 4);
}

function accentOf(item: MaterialId, fallback: string): string {
  if (!isMaterialId(item)) return fallback;
  const c = getMaterialType(item).icon.colors[1];
  return c && isPaletteName(c) ? paletteColor(c) : fallback;
}

// ---- drinks ----
function drink(g: THREE.Group, item: MaterialId): void {
  // A flask shows its body colour: take the icon's first colour (glowcap cyan, moonmilk plum), the data colour of those is a pale grey.
  const vessel = drinkVessel(item);
  const icon0 = isMaterialId(item) ? getMaterialType(item).icon.colors[0] : undefined;
  const col = vessel === 'flask' && icon0 && isPaletteName(icon0) ? paletteColor(icon0) : itemColor(item);
  const fill = solid(col, 0.35, item.startsWith('glowcap') ? 0.2 : 0);
  const tier = drinkTier(item);
  const band = tier ? brass() : null;
  const dark = col === paletteColor('walnut') || col === paletteColor('night') || item.includes('stout') || item.includes('porter');
  const foamCol: PaletteName = dark ? 'cream' : 'white';
  switch (vessel) {
    case 'tankard': {
      // Oak staves, a walnut foot, two iron hoops, a tan lip; the drink fills to the lip under a foam cap.
      cy(g, 0.112, 0.118, 0.035, 'walnut', 0);
      cy(g, 0.108, 0.112, 0.19, 'oak', 0.03);
      for (const hy of [0.07, 0.17]) hoop(g, 0.116, 0.026, band ?? pewter(), hy);
      cy(g, 0.114, 0.11, 0.024, tier === 'vintage' || tier === 'reserve' ? brass() : 'tan', 0.214);
      cy(g, 0.098, 0.098, 0.012, fill, 0.226, 10, 0, 0, true);
      foam(g, 0.1, 0.242, foamCol);
      handle(g, 0.12, 0.13, 0.06, 0.024, 'oak');
      break;
    }
    case 'stein': {
      // A bellied clay stein: sand belly, clay foot and lip, a thin foam ring.
      cy(g, 0.09, 0.1, 0.03, 'clay', 0);
      cy(g, 0.12, 0.1, 0.09, 'sand', 0.03);
      cy(g, 0.1, 0.12, 0.08, 'sand', 0.12);
      if (band) hoop(g, 0.122, 0.022, band, 0.11);
      cy(g, 0.104, 0.1, 0.03, tier === 'vintage' || tier === 'reserve' ? brass() : 'clay', 0.2);
      cy(g, 0.09, 0.09, 0.01, fill, 0.222, 10, 0, 0, true);
      foam(g, 0.075, 0.235, foamCol);
      handle(g, 0.115, 0.13, 0.055, 0.022, 'clay');
      break;
    }
    case 'goblet': {
      // A brass goblet: round foot, fat stem with a knop, a wide cup, the wine to the brim (no foam).
      cy(g, 0.085, 0.095, 0.03, brass(), 0);
      cy(g, 0.035, 0.045, 0.07, brass(), 0.03);
      sp(g, 0.05, brass(), 0, 0.1, 0).scale.y = 0.6;
      cy(g, 0.115, 0.06, 0.12, brass(), 0.11);
      if (band) ring(g, 0.1, 0.014, mat('crimson'), 0.17);
      cy(g, 0.104, 0.104, 0.01, fill, 0.224, 10, 0, 0, true);
      if (tier === 'vintage' || tier === 'reserve') ring(g, 0.114, 0.012, brass(), 0.232);
      break;
    }
    case 'flask': {
      // A round flask full of the drink (its colour IS the body), a white glint, a cream neck and a walnut cork.
      cy(g, 0.075, 0.085, 0.025, 'walnut', 0);
      sp(g, 0.115, fill, 0, 0.125, 0, true, 10, 8);
      sp(g, 0.03, 'white', -0.05, 0.17, 0.06, true, 6, 4);
      if (band) ring(g, 0.112, 0.014, band, 0.11);
      cy(g, 0.04, 0.05, 0.06, 'cream', 0.215);
      cy(g, 0.034, 0.03, 0.04, 'walnut', 0.27);
      break;
    }
  }
}

// ---- dishes ----
function dish(g: THREE.Group, item: MaterialId): void {
  const col = itemColor(item);
  const food = solid(col, 0.7);
  const acc = solid(accentOf(item, paletteColor('cream')), 0.7);
  const shape = dishShape(item);
  if (shape === 'bowl') {
    // An oak bowl with a tan rim, the soup to the brim, two chunks and a steam wisp.
    cy(g, 0.085, 0.07, 0.03, 'walnut', 0);
    cy(g, 0.15, 0.09, 0.09, 'oak', 0.03);
    ring(g, 0.145, 0.02, mat('tan'), 0.12);
    cy(g, 0.132, 0.132, 0.01, food, 0.11, 14, 0, 0, true);
    sp(g, 0.04, acc, -0.04, 0.126, -0.02, true).scale.y = 0.6;
    sp(g, 0.032, acc, 0.05, 0.126, 0.03, true).scale.y = 0.6;
    wisp(g, 0.21);
    return;
  }
  // A cream plate with a sand rim (light top), the food on it.
  cy(g, 0.15, 0.13, 0.025, 'sand', 0, 12);
  cy(g, 0.2, 0.15, 0.02, 'cream', 0.025, 14);
  ring(g, 0.19, 0.016, mat('white'), 0.046);
  const y = 0.045;
  switch (shape) {
    case 'pie': {
      // A deep round pie: crust wall, the filling on top, a fat crust rim and a cut slice gap read by two crust bars.
      cy(g, 0.13, 0.13, 0.06, 'tan', y, 12);
      cy(g, 0.115, 0.115, 0.01, food, y + 0.055, 12, 0, 0, true);
      ring(g, 0.122, 0.022, mat('sand'), y + 0.065);
      for (const a of [0.4, 1.9]) {
        const b = put(g, new THREE.BoxGeometry(0.2, 0.016, 0.03), 'sand', 0, y + 0.07, 0, true);
        b.rotation.y = a;
      }
      wisp(g, y + 0.14);
      break;
    }
    case 'skewer': {
      // Two skewers side by side, three fat chunks each (the dish colour and its accent).
      for (const z of [-0.05, 0.05]) {
        const stick = put(g, new THREE.CylinderGeometry(0.01, 0.01, 0.34, 5), 'tan', 0, y + 0.04, z, true);
        stick.rotation.z = Math.PI / 2;
        [-0.09, 0, 0.09].forEach((x, i) => {
          put(g, new THREE.BoxGeometry(0.065, 0.06, 0.06), i === 1 ? acc : food, x, y + 0.04, z, true);
        });
      }
      break;
    }
    case 'fish': {
      // A whole grilled fish with a tail fin and a lemon-ish garnish dot.
      const body = sp(g, 0.1, food, -0.01, y + 0.04, 0, true, 10, 6);
      body.scale.set(1.45, 0.5, 0.75);
      const tail = put(g, new THREE.ConeGeometry(0.06, 0.09, 4), food, 0.16, y + 0.04, 0, true);
      tail.rotation.z = Math.PI / 2;
      tail.scale.z = 0.45;
      sp(g, 0.035, 'butter', -0.08, y + 0.03, 0.09, true).scale.y = 0.6;
      sp(g, 0.012, 'night', -0.1, y + 0.06, 0.045, true, 5, 4);
      break;
    }
    case 'roast': {
      // Three roast lumps and a green sprig, a steam wisp.
      sp(g, 0.06, food, -0.055, y + 0.035, 0.01, true).scale.y = 0.8;
      sp(g, 0.055, food, 0.06, y + 0.032, -0.02, true).scale.y = 0.8;
      sp(g, 0.05, acc, 0.0, y + 0.03, 0.07, true).scale.y = 0.8;
      sp(g, 0.03, 'green', 0.02, y + 0.075, -0.04, true, 6, 4);
      wisp(g, y + 0.13);
      break;
    }
    default: {
      // A heaped helping with an accent topping.
      sp(g, 0.11, food, 0, y + 0.01, 0, true, 10, 6).scale.y = 0.6;
      sp(g, 0.04, acc, 0.02, y + 0.07, 0.02, true).scale.y = 0.7;
      wisp(g, y + 0.15);
    }
  }
}

/** The model of a carried / served drink or dish (stands on y = 0, faces +z, handle to +x). Not pickable by itself (callers decide). */
export function carryModel(item: MaterialId): THREE.Group {
  const g = new THREE.Group();
  g.name = `carry:${item}`;
  if (isDrinkId(item)) drink(g, item);
  else dish(g, item);
  return g;
}

/** An empty leftover (a drunk mug, an eaten plate): hides the drink, the food and the steam, keeps the vessel. */
export function setCarryEmpty(g: THREE.Object3D, empty: boolean): void {
  g.traverse((o) => {
    if (o.userData.contents) o.visible = !empty;
  });
}

/** The waiter's oval wooden tray: a walnut underside, an oak deck, a tan raised rim and two fat end grips. 0.8 x 0.56, deck at TRAY_DECK_Y. */
export function waiterTray(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'waiter-tray';
  const oval = new THREE.Group();
  cy(oval, 0.36, 0.33, 0.025, 'walnut', 0, 20);
  cy(oval, 0.38, 0.37, 0.025, 'oak', 0.025, 20);
  ring(oval, 0.375, 0.028, mat('tan'), 0.055);
  oval.scale.z = 0.7;
  g.add(oval);
  for (const sx of [-1, 1]) {
    const grip = put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), 'tan', sx * 0.4, 0.045, 0);
    grip.rotation.x = Math.PI / 2;
  }
  return g;
}

/** Fills a tray group (child 0 = the tray) with up to 3 items laid out by trayLayout. */
export function fillTray(tray: THREE.Group, items: readonly MaterialId[]): void {
  for (const child of [...tray.children].slice(1)) tray.remove(child);
  const spots = trayLayout(items.length);
  items.slice(0, 3).forEach((item, i) => {
    const m = carryModel(item);
    m.scale.setScalar(trayScale(item));
    const at = spots[i]!;
    m.position.set(at.x, TRAY_DECK_Y, at.z);
    tray.add(m);
  });
}

/** Triangles of a model (tests, CH8 budget). */
export function triangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    n += (geo.index ? geo.index.count : geo.attributes.position!.count) / 3;
  });
  return n;
}
