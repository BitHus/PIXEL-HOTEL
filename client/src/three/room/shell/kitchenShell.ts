// TAVERN LOOK 13 DEC, SLICE 1 THE KITCHEN (docs/PLAN-TAVERN-LOOK-10DEC.md K1-K7): the tavern's kitchen annex gets kitchen architecture
// for free, built from the annex rectangle alone: a stone COOKING HEARTH with a brick hood and chimney in the north wall (fire, cauldron,
// spit roast), a BREAD OVEN with a wood store, a POT RAIL with copper pans, two PLANK SHELVES with crocks and a cheese, pegs with sacks,
// onions and garlic, hams, sausages and herbs hung high, stone posts at the mouth and a kerb in the floor. It never takes a cell (S2):
// every part is in the wall (at most SHELL_DEPTH into the room), outward through it, or hangs above head height. Look only.
import * as THREE from 'three';
import { OVEN_Z0, OVEN_Z1, type PaletteName } from '@pixel-hotel/shared';
import { cyl, mat } from '../../kit.ts';
import { Craft, plainMug } from '../../models/craft.ts';
import { bottleUp, hook, hungHerbs, hungPan, ironBar, jug, rackEnd, standingPlate } from '../../models/fittings.ts';
import { archTop, cord, disc, lump, SHELL_DEPTH, slab, wallFrame, YieldBatch } from './shellKit.ts';
import { BEAM, RAIL, STONE, STONE_DARK, STONE_LIT } from './tones.ts';

/** The annex in units (cells): x0..x1 west to east, z0..z1 north to south. */
export interface AnnexUnits {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** A flame the world draws (instanced): base point and size. */
export interface ShellFlame {
  x: number;
  y: number;
  z: number;
  s: number;
}

/** Where the kitchen's wall pieces go along the north wall (pure): the hearth's three columns and the pot rail's span (units). */
export interface KitchenLayout {
  /** The north-wall columns the cooking hearth stands in (its wall pieces start at HEARTH_LINTEL_Y), or [] when no stretch is wide enough. */
  hearth: number[];
  /** The pot rail's x span, or null. */
  rail: [number, number] | null;
  /** TAVERN CLUTTER 18 DEC: false = a piece stands in the bread oven's cells (shared kitchenFixtures.ts ovenCells): the oven gives way. */
  oven?: boolean;
}

/**
 * The layout of the north wall (pure). doorCols = north-wall columns an Inn door stands in (the cellar door): nothing goes there. The
 * hearth takes three columns of the widest free stretch: against the west wall when that stretch starts there and has under 5 cells
 * (a snug corner hearth), else centred in it. The pot rail takes the free span beside the hearth (else the widest left), RAIL_MIN to 1.8.
 * T13C-1 (tester 13 Dec C): `blocked` = x spans of the player's wall items on that wall. The hearth (a fixed shell part, it cannot fold)
 * GIVES WAY: it only stands where its whole width (mantel overhang HEARTH_SPILL included) is clear of them, else elsewhere, else nowhere.
 * The player's items are never moved or refused. The pot rail keeps its spot (it folds away behind an item, S3).
 */
export function kitchenLayout(a: AnnexUnits, doorCols: readonly number[], blocked: readonly (readonly [number, number])[] = [], westBlocked: readonly (readonly [number, number])[] = []): KitchenLayout {
  const free = (c: number): boolean => c >= a.x0 && c < a.x1 && !doorCols.includes(c);
  const clear = (c: number): boolean => free(c) && !blocked.some(([b0, b1]) => b0 < c + 1 + HEARTH_SPILL && b1 > c - HEARTH_SPILL);
  const runs = (used: readonly number[], ok = free): [number, number][] => {
    const out: [number, number][] = [];
    for (let c = a.x0; c < a.x1; c++) {
      if (!ok(c) || used.includes(c)) continue;
      const s0 = c;
      while (c + 1 < a.x1 && ok(c + 1) && !used.includes(c + 1)) c++;
      out.push([s0, c + 1]);
    }
    return out.sort((p, q) => q[1] - q[0] - (p[1] - p[0]) || p[0] - q[0]);
  };
  const widest = runs([], clear)[0];
  let hearth: number[] = [];
  if (widest && widest[1] - widest[0] >= 3) {
    const w = widest[1] - widest[0];
    const c0 = widest[0] === a.x0 && w < 5 ? widest[0] : widest[0] + Math.floor((w - 3) / 2);
    hearth = [c0, c0 + 1, c0 + 2];
  }
  // The pot rail: the free stretch next to the hearth first (pans by the fire), else the widest one left.
  const rest = runs(hearth);
  const byHearth = rest.find((r) => hearth.includes(r[0] - 1) || hearth.includes(r[1]));
  const left = byHearth ?? rest[0];
  let rail: [number, number] | null = null;
  if (left) {
    // Keep clear of the hearth's stone surround (0.2) and of doors and corners (0.15).
    const x0 = left[0] + (hearth.includes(left[0] - 1) ? 0.25 : 0.15);
    const x1 = left[1] - (hearth.includes(left[1]) ? 0.25 : 0.15);
    if (x1 - x0 >= RAIL_MIN) {
      const mid = (x0 + x1) / 2;
      const half = Math.min(0.9, (x1 - x0) / 2);
      rail = [mid - half, mid + half];
    }
  }
  // TAVERN CLUTTER 18 DEC: the bread oven (west wall, z0 + OVEN_Z0 .. OVEN_Z1) gives way to anything that stands against it.
  const oven = !westBlocked.some(([b0, b1]) => b0 < a.z0 + OVEN_Z1 && b1 > a.z0 + OVEN_Z0);
  return oven ? { hearth, rail } : { hearth, rail, oven: false };
}

/** How far the hearth's mantel reaches past its three columns on each side (units): 3.5 wide over 3 columns. */
export const HEARTH_SPILL = 0.25;

/** The shortest pot rail worth hanging (units). */
export const RAIL_MIN = 0.55;

/** Height of the hearth's stone lintel: the wall pieces over the hearth start here. */
export const HEARTH_LINTEL_Y = 1.25;

export interface KitchenShellParts {
  /** The north wall group (normal 0,-1), the west wall group (-1,0), the east wall group (1,0) and the static group. */
  north: THREE.Group;
  west: THREE.Group;
  east: THREE.Group;
  stat: THREE.Group;
  /** K1 22 DEC: parts of wall pieces that keep standing (at most FOOT_H high) when their wall is cut away; absent = none. */
  foot?: THREE.Group;
  /** Lit glass (the windows' material): embers and the oven mouth share it (no new draw call). */
  glass: THREE.Material;
  /** KITCHEN APART (SAVE 56): apartShell.ts trims the open kitchen floor. */
  apart?: boolean;
  /** TAVERN SLICE 5 (K5): the room's id: which food hangs from the wall plate and the herbs' colours (same room = same row). */
  seed?: number;
  /** TAVERN SLICE 5: the Low graphics tier drops the hanging row and the herbs (plan section 7). */
  low?: boolean;
}

export interface KitchenShell {
  flames: ShellFlame[];
  light: THREE.PointLight;
  /** Shelves, pans and hung food on both walls (chunks tagged 'north' / 'west'): finish after the walls' mergeStatic. */
  yields: YieldBatch;
}

/** Builds the kitchen shell into the given groups (layout from kitchenLayout). */
export function buildKitchenShell(a: AnnexUnits, lay: KitchenLayout, p: KitchenShellParts): KitchenShell {
  const north = wallFrame(p.north, 0, -1, 0, a.z0); // local x = world x, local z = world z - z0 (into the room)
  const west = wallFrame(p.west, -1, 0, a.x0, 0); // local x = -world z, local z = world x - x0
  const yields = new YieldBatch();
  const cx = lay.hearth.length ? lay.hearth[0]! + 1.5 : null;
  const flames = cx === null ? [] : hearth(north, cx, p.glass, yields);
  // The bread oven and its herbs stand at the north end of the WEST wall (the north wall is the hearth's and the cellar door's).
  const oz = a.z0 + 0.95;
  if (lay.oven !== false) {
    oven(west, -oz, p.glass);
    if (p.foot) ovenFoot(wallFrame(p.foot, -1, 0, a.x0, 0), -oz);
  }
  // The hearth's firebox stands outside the wall: a brick base carries it down to the grass (it hung over the void when the wall was cut).
  if (cx !== null && p.foot) slab(wallFrame(p.foot, 0, -1, 0, a.z0), 2.9, 0.64, 0.66, 'oak', cx, -0.65, -0.54);
  const seed = p.seed ?? 0;
  if (!p.low) herbs(yields.chunk(west, 'west'), -oz, seed);
  if (lay.rail) potRail(yields.chunk(north, 'north'), lay.rail[0], lay.rail[1]);
  shelves(yields, west, a, seed, !p.low);
  // Small details cast no shadow (the proxy budget): only the masses (firebox, hood, chimney, oven) do.
  for (const fr of [north, west]) fr.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.dynamic) return;
    const g = o.geometry as THREE.BufferGeometry;
    g.computeBoundingBox();
    const sz = g.boundingBox!.getSize(new THREE.Vector3()).multiply(o.scale);
    if (Math.max(sz.x, sz.y, sz.z) < 0.7) o.castShadow = false;
  });
  // The mouth: an oak post at each corner where the annex meets the tavern's back wall (no lintel: it would hide the staff, S4).
  // KITCHEN APART step 2: keep the full width clear in front of the kitchen and serving hatch.
  if (!p.apart) {
    slab(p.west, 0.26, 2.3, 0.26, 'walnut', a.x0, 0, a.z1);
    slab(p.east, 0.26, 2.3, 0.26, BEAM, a.x1, 0, a.z1);
    // The kerb: a flat stone strip in the floor along the annex mouth (a decal: walkable, takes no cell).
    slab(p.stat, a.x1 - a.x0, 0.018, 0.16, STONE_LIT, (a.x0 + a.x1) / 2, 0, a.z1).castShadow = false;
  }
  // The fire's own warm light, low from the back wall (no shadow: a point shadow renders every caster six more times).
  const light = new THREE.PointLight('#ffc79c', cx === null ? 5 : 9, 10, 1.05);
  if (cx === null) light.position.set(a.x0 + 0.6, 0.7, oz);
  else light.position.set(cx, 0.75, a.z0 + 0.5);
  p.stat.add(light);
  return { flames: flames.map((f) => ({ x: f.x, y: f.y, z: f.z + a.z0, s: f.s })), light, yields };
}

/** K1 THE COOKING HEARTH: a stone surround on the wall face, the firebox OUTWARD behind the wall, a stepped brick hood and chimney. */
function hearth(f: THREE.Group, cx: number, glass: THREE.Material, y: YieldBatch): ShellFlame[] {
  const H = HEARTH_LINTEL_Y;
  // Firebox (outward, v < 0): sooty inner skin, brick outer shell, side walls, roof, ash bed.
  slab(f, 2.5, H, 0.05, 'outline', cx, 0, -0.72);
  slab(f, 2.9, H + 0.15, 0.12, STONE_DARK, cx, 0, -0.81);
  // HEARTH GLITCH 15 DEC: the side walls sit 1 cm back from the jambs' inner faces (at 1.27 they shared the jamb's face plane: z-fight).
  for (const s of [-1, 1]) slab(f, 0.16, H, 0.62, STONE_DARK, cx + s * 1.28, 0, -0.45);
  slab(f, 2.9, 0.16, 0.8, STONE_DARK, cx, H, -0.5);
  slab(f, 2.4, 0.06, 0.62, 'walnut', cx, 0, -0.42).castShadow = false;
  // The fire: three logs on glowing embers (the windows' lit glass), two flames (drawn instanced by the world).
  slab(f, 1.5, 0.05, 0.42, glass, cx, 0.04, -0.38);
  for (const [dx, dz, turn] of [[-0.35, -0.42, 0.25], [0.3, -0.36, -0.2], [0, -0.48, 0.05]] as const) {
    const log = cyl(f, 0.075, 0.075, 0.9, 'walnut', cx + dx, 0.12, dz, 6);
    log.rotation.set(0, turn, Math.PI / 2);
    log.position.y = 0.13;
  }
  // The crane and the cauldron (left), the spit with a roast (right): inside the firebox.
  slab(f, 0.05, 0.9, 0.05, 'dusk', cx - 1.12, 0.2, -0.3);
  slab(f, 0.8, 0.05, 0.05, 'dusk', cx - 0.75, 1.05, -0.3);
  slab(f, 0.03, 0.3, 0.03, 'dusk', cx - 0.45, 0.76, -0.3);
  cyl(f, 0.27, 0.2, 0.3, 'outline', cx - 0.45, 0.44, -0.32, 8);
  cyl(f, 0.29, 0.29, 0.04, 'walnut', cx - 0.45, 0.72, -0.32, 8);
  cyl(f, 0.24, 0.24, 0.02, 'clay', cx - 0.45, 0.75, -0.32, 8).castShadow = false;
  for (const dx of [0.15, 1.0]) slab(f, 0.04, 0.62, 0.04, 'dusk', cx + dx, 0, -0.25);
  const spit = cyl(f, 0.02, 0.02, 1.0, 'dusk', cx + 0.58, 0.58, -0.25, 4);
  spit.rotation.z = Math.PI / 2;
  spit.position.y = 0.6;
  lump(f, 0.26, 0.15, 0.15, 'oak', cx + 0.58, 0.6, -0.25);
  // The stone surround on the wall face: quoined jambs, a lintel, an oak mantel with three pewter mugs (mugs yield, the mantel stays).
  const D = SHELL_DEPTH;
  for (const s of [-1, 1]) {
    const jx = cx + s * 1.42;
    slab(f, 0.46, H, 0.2 + D - 0.02, STONE, jx, 0, (D - 0.02 - 0.2) / 2);
    const blocks: [number, number, number, THREE.Material][] = [[0, 0.42, 0.5, STONE_LIT], [0.44, 0.4, 0.4, STONE_DARK], [0.86, 0.38, 0.52, STONE_LIT]];
    for (const [y0, h, w, c] of blocks) slab(f, w, h - 0.03, 0.03, c, jx + s * (0.5 - w) * 0.25, y0 + 0.015, D - 0.02);
  }
  slab(f, 3.3, 0.22, 0.2 + D - 0.02, STONE, cx, H, (D - 0.02 - 0.2) / 2);
  slab(f, 3.0, 0.03, 0.03, STONE_LIT, cx, H + 0.1, D - 0.02);
  slab(f, 3.5, 0.15, 0.2 + D, BEAM, cx, H + 0.22, D / 2 - 0.1);
  const mugs = y.chunk(f, 'north');
  for (const dx of [-1.25, -1.05, 1.15]) {
    cyl(mugs, 0.06, 0.06, 0.13, 'silver', cx + dx, H + 0.37, 0.12, 8);
    slab(mugs, 0.03, 0.07, 0.04, 'silver', cx + dx + 0.075, H + 0.4, 0.12);
  }
  cyl(mugs, 0.05, 0.05, 0.16, 'cream', cx + 0.85, H + 0.37, 0.12, 6);
  // The hood: two brick courses stepping in, a soot stain over the opening, the chimney breast up through the roof line.
  const h1 = H + 0.37;
  slab(f, 3.0, 2.3 - h1 - 0.25, 0.2 + D - 0.04, STONE, cx, h1, (D - 0.04 - 0.2) / 2);
  // Keep the soot strip below the masonry. Overlapping front faces flicker when the camera moves.
  slab(f, 1.9, 0.055, 0.02, 'walnut', cx, h1 + 0.01, D - 0.03);
  slab(f, 2.2, 0.25, 0.2 + D - 0.12, STONE_DARK, cx, 2.05, (D - 0.12 - 0.2) / 2);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 5; i++) {
      const x = cx - 1.22 + i * 0.55 + r * 0.24;
      slab(f, 0.46, 0.11, 0.02, STONE, x, h1 + 0.1 + r * 0.16, D - 0.03);
    }
  for (let i = 0; i < 4; i++) slab(f, 0.44, 0.1, 0.02, STONE, cx - 0.8 + i * 0.53, 2.12, D - 0.11);
  // Chimney breast above the wall top (outward, seen over the roof line from the room and from the island).
  // OP-3 (owner 17 Dec: "the hearth / chimney looks loose and floating"): the stack starts INSIDE the hood's top course (no seam at the
  // wall top), sits on a stone collar as wide as the wall is deep, and stops lower (a squat stack with a cap, no tall box in the air).
  slab(f, 1.6, 0.1, 1.2, STONE, cx, 2.28, -0.36);
  slab(f, 1.3, 0.78, 0.95, STONE, cx, 2.1, -0.32);
  slab(f, 1.5, 0.12, 1.1, STONE_LIT, cx, 2.88, -0.32);
  // 21 Dec look round (point 8): running bond in two close brick tints with dark mortar joints, a stone cap on top.
  for (const y of [2.3, 2.5, 2.7]) slab(f, 1.32, 0.02, 0.97, STONE_DARK, cx, y, -0.32);
  // Two full bricks alternate with a centred brick and two half bricks inside the 1.3-wide flue.
  for (const dx of [-0.3, 0.3]) slab(f, 0.5, 0.12, 0.02, STONE_LIT, cx + dx, 2.44, 0.16);
  for (const dx of [-0.45, 0, 0.45]) slab(f, dx === 0 ? 0.5 : 0.22, 0.12, 0.02, STONE_LIT, cx + dx, 2.66, 0.16);
  return [
    { x: cx - 0.2, y: 0.1, z: -0.4, s: 0.3 },
    { x: cx + 0.35, y: 0.1, z: -0.45, s: 0.22 },
  ];
}

/** K1 22 DEC: the most a standing foot rises over the floor (units). */
export const FOOT_H = 0.5;

/**
 * K1 22 DEC: what is left of the bread oven when its wall folds down: the stone base with a low ring of stones round glowing coals. It hides
 * inside the whole oven while the wall stands (1 to 4 cm smaller on every side) and never leaves the wall's own thickness.
 */
function ovenFoot(f: THREE.Group, ox: number): void {
  slab(f, 1.14, 0.41, 0.42, STONE, ox, 0, 0.035);
  slab(f, 0.9, 0.02, 0.32, 'outline', ox, 0.41, 0.035);
  for (const [dx, dz, r, c] of [[-0.26, 0.03, 0.12, 'gold'], [-0.05, 0.08, 0.13, 'orange'], [0.12, 0, 0.12, 'gold'], [0.28, 0.07, 0.11, 'orange']] as const) lump(f, r, 0.07, r * 0.8, c, ox + dx, 0.43, dz);
  slab(f, 0.98, 0.09, 0.08, STONE_LIT, ox, 0.41, -0.135);
  for (const s of [-1, 1]) slab(f, 0.12, 0.09, 0.36, STONE_LIT, ox + s * 0.45, 0.41, 0.04);
}

/** K2 THE BREAD OVEN: a stone front with an arched top on the wall face, a glowing mouth, a log store. K1 22 DEC: nothing outside the wall
 *  line any more (the dome and its base folded down to a pink plate over the grass). */
function oven(f: THREE.Group, ox: number, glass: THREE.Material): void {
  const D = SHELL_DEPTH;
  hide(slab(f, 1.2, 0.42, 0.16 + D, STONE, ox, 0, D / 2 - 0.12), (_x, y) => Math.abs(y) > 0.5);
  // The log store lies in the shadow of the ledge (29 DEC: its logs were sunk in the stone, nobody saw them).
  pane(f, 0.84, 0.28, mat('outline'), ox, 0.07, D - 0.03);
  for (const [dx, dy, len, c] of [[-0.02, 0.135, 0.76, 'walnut'], [0.05, 0.255, 0.6, 'oak']] as const) lyingLog(f, ox + dx, dy, D - 0.028, len, 0.062, c);
  slab(f, 1.2, 0.04, 0.2 + D, STONE_LIT, ox, 0.42, D / 2 - 0.1);
  hide(slab(f, 1.1, 0.4, 0.2 + D - 0.04, STONE, ox, 0.46, D / 2 - 0.12), (_x, y) => Math.abs(y) > 0.5);
  archTop(f, 0.55, 0.2 + D - 0.04, STONE_LIT, ox, 0.86, D / 2 - 0.12);
  // 29 DEC (the hole looked painted on): a ring of bricks stands out round a deep mouth, embers inside.
  pane(f, 0.44, 0.24, mat('outline'), ox, 0.52, D - 0.03);
  const vault = new THREE.Mesh(new THREE.CircleGeometry(0.22, 5, 0, Math.PI), mat('outline'));
  vault.position.set(ox, 0.76, D - 0.03);
  dim(vault.geometry);
  f.add(vault);
  // The fire inside: a bed of embers in lumps, two charred logs crossed over it.
  for (const [dx, w, h] of [[-0.12, 0.17, 0.11], [0.02, 0.2, 0.15], [0.14, 0.15, 0.1]] as const) {
    for (const [m, k, z, shade] of [[mat('rust'), 1, 0, 0.25], [mat('orange'), 0.62, 0.002, 0]] as const) {
      const ember = new THREE.Mesh(new THREE.CircleGeometry(1, 3, 0, Math.PI), m);
      dim(ember.geometry, shade);
      ember.scale.set((w / 2) * k, h * k, 1);
      ember.position.set(ox + dx, 0.525, D - 0.024 + z);
      f.add(ember);
    }
  }
  pane(f, 0.3, 0.022, glass, ox, 0.526, D - 0.02).receiveShadow = true; // like the window glass, so both are one draw (tavernBudget.test.ts)
  for (const [dx, dy, turn] of [[-0.03, 0.572, 0.24], [0.04, 0.585, -0.32]] as const) pane(f, 0.32, 0.045, mat('walnut'), ox + dx, dy - 0.022, D - 0.012, turn, 0.5);
  for (const s of [-1, 1]) hide(slab(f, 0.1, 0.25, 0.08, 'clay', ox + s * 0.27, 0.51, D - 0.04), BACK);
  for (let i = 0; i < 5; i++) {
    const t = ((i + 0.5) / 5) * Math.PI;
    const m = slab(f, 0.1, 0.165, 0.08, i === 2 ? STONE_LIT : i % 2 ? 'clay' : 'rust', ox, 0, D - 0.04);
    m.position.set(ox + Math.cos(t) * 0.27, 0.76 + Math.sin(t) * 0.27, D - 0.04);
    m.rotation.z = t;
    hide(m, BACK);
  }
}

type Side = (nx: number, ny: number, nz: number) => boolean;
const BACK: Side = (_x, _y, z) => z < -0.5;
/** Leaves out the sides of a box that lie against other stone: nobody sees them, but the tavern's triangle budget counts them. */
function hide(m: THREE.Mesh, side: Side): void {
  const g = m.geometry.clone();
  const at = g.getIndex()!;
  const n = g.getAttribute('normal');
  const keep: number[] = [];
  for (let i = 0; i < at.count; i += 3) if (!side(n.getX(at.getX(i)), n.getY(at.getX(i)), n.getZ(at.getX(i)))) keep.push(at.getX(i), at.getX(i + 1), at.getX(i + 2));
  g.setIndex(keep);
  g.clearGroups();
  m.geometry = g;
}

/** A round log lying along a wall, seen from its side: the front half only, pressed flat so it stays inside the wall's depth. */
function lyingLog(g: THREE.Group, x: number, y: number, z: number, len: number, r: number, c: PaletteName): void {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 3, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).scale(1, 1, 0.3), mat(c));
  dim(log.geometry, 0.36); // in the shade of its niche
  log.position.set(x, y, z);
  log.receiveShadow = true;
  g.add(log);
}

/** One flat pane that faces the room, y = its bottom: a dark hole or embers in a wall (2 triangles; a slab costs 12). */
function pane(g: THREE.Group, w: number, h: number, m: THREE.Material, x: number, y: number, z: number, turn = 0, shade = 1): THREE.Mesh {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  face.position.set(x, y + h / 2, z);
  face.rotation.z = turn;
  dim(face.geometry, shade);
  g.add(face);
  return face;
}
/** What lies inside a hole: its normals turn away from the room (`k` 1 = wholly), so the lamps light it less (the hole shone pink-brown). */
function dim(geo: THREE.BufferGeometry, k = 1): void {
  const n = geo.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i).lerp(AWAY, k).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}
const AWAY = new THREE.Vector3(0, -0.5, -0.87);

/** Flat details face into the room from an existing wall prop, sharing its cutaway and palette batch. */
function inlay(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, colour: PaletteName, sides = 8, turn = 0): void {
  const face = new THREE.Mesh(new THREE.CircleGeometry(1, sides), mat(colour));
  face.scale.set(w / 2, h / 2, 1);
  face.position.set(x, y, z);
  face.rotation.z = turn;
  face.receiveShadow = true;
  g.add(face);
}

/** K3 THE POT RAIL: a riveted iron bar with hooks; copper pans, a bunch of herbs and a ladle hang from it (models/fittings.ts). */
function potRail(g: THREE.Group, x0: number, x1: number): void {
  if (x1 - x0 < RAIL_MIN - 0.01) return;
  const [Y, c] = [1.82, new Craft(0)];
  ironBar(c, x0, x1, Y, 0);
  const kinds = x1 - x0 >= 1.3 ? ['big', 'small', 'herbs', 'ladle'] : x1 - x0 >= 0.8 ? ['big', 'herbs', 'small'] : ['small', 'ladle'];
  const step = (x1 - x0 - 0.2) / kinds.length;
  kinds.forEach((k, i) => {
    const x = x0 + 0.1 + step * (i + 0.5);
    hook(c, x, Y, 0);
    const [y, z] = [Y - 0.13, 0.155];
    if (k === 'big') hungPan(c, x, y, z, 0.17, 0.2);
    else if (k === 'small') hungPan(c, x, y, z, 0.125, 0.16);
    else if (k === 'herbs') hungHerbs(c, x, y, z, 1);
    else {
      c.board(0.035, 0.32, 0.022, 'iron', x, y - 0.33, z - 0.01, { edge: 0, grain: 'y' });
      c.turn([[0, 0], [0.05, 0.012], [0.066, 0.055], [0, 0.05]], 7, 'iron', x, y - 0.36, z + 0.035);
    }
  });
  c.finish(g);
}

/** K5 herb bloom colours by room seed: lavender (plum, 20 Dec: not orchid), tansy, rose hips (crimson, not rose). */
const HERB_BLOOM: readonly PaletteName[] = ['plum', 'gold', 'crimson'];

/** K5 (west): tied herbs drying upside down over the bread oven; the middle bundle's bloom colour comes from the room seed. */
function herbs(c: THREE.Group, ox: number, seed: number): void {
  const bloom = HERB_BLOOM[hungHash(seed, 7) % HERB_BLOOM.length]!;
  for (const i of [-1, 0, 1]) {
    const x = ox + i * 0.35, y = i === 0 ? 2.03 : 2.08;
    cord(c, x, 2.2, y - 0.04, 0.14, 'tan');
    for (const side of [-1, 1]) {
      inlay(c, x + side * 0.06, y - 0.135, 0.16, 0.108, 0.3, 'forest', 6, side * 0.45);
    }
    inlay(c, x, y - 0.16, 0.17, 0.13, 0.35, 'green', 6);
    inlay(c, x, y - 0.034, 0.18, 0.14, 0.06, 'butter', 6);
    if (!i) for (const side of [-1, 0, 1]) {
      inlay(c, x + side * 0.092, y - (side ? 0.24 : 0.31), 0.18, 0.084, 0.135, bloom, 6, side * 0.45);
    }
  }
}

/** K4 + K5 (west wall): two plank shelves with crocks, jars, a cheese and bowls; pegs with sacks, onions and garlic; hams and sausages. */
function shelves(y: YieldBatch, f: THREE.Group, a: AnnexUnits, seed: number, hungRow: boolean): void {
  // local x = -world z: shelves from world z 1.8 to 3.45 (above the barrel), pegs from z 3.65 to 4.85 (the oven has the north end).
  const D = 0.26;
  const s0 = -(a.z0 + 3.45);
  const s1 = -(a.z0 + 1.8);
  const sc = (s0 + s1) / 2;
  const sw = s1 - s0;
  // Two thick shelves between curled ends: mugs, a cheese and bottles below, crocks and standing plates above.
  for (const [i, yy] of [1.15, 1.62].entries()) {
    const g = y.chunk(f, 'west');
    const c = new Craft(0);
    for (const x of [s0 + 0.13, s1 - 0.13]) rackEnd(c, x, yy - 0.2, 0, 0.23, 0.34, [0.225], 'chestnut', 0.08);
    c.board(sw, 0.065, D, 'oak', sc, yy, D / 2 + 0.005, { edge: 0.02 });
    c.board(sw - 0.34, 0.07, 0.03, 'chestnut', sc, yy + 0.065, 0.018, { edge: 0 });
    const t = yy + 0.065;
    if (i === 0) {
      plainMug(c, s0 + 0.33, t, 0.14, 'forest', 0.95, -0.5);
      plainMug(c, s0 + 0.63, t, 0.14, 'cream', 0.95, -0.5);
      c.turn([[0, 0], [0.12, 0], [0.12, 0.11], [0, 0.11]], 10, 'grain', s0 + 0.93, t, 0.13);
      bottleUp(c, s0 + 1.17, t, 0.13, 0.29, 'forest', 0.06, 6);
      bottleUp(c, s0 + 1.33, t, 0.13, 0.25, 'chestnut', 0.06, 6);
    } else {
      jug(c, s0 + 0.33, t, 0.13, 'forest', 0.25, 0.3);
      jug(c, s0 + 0.62, t, 0.13, 'clay', 0.21, 0.3);
      for (const dx of [0.91, 1.17]) standingPlate(c, s0 + dx, t, 0.07, 0.125);
      jug(c, s0 + 1.38, t, 0.13, 'cream', 0.22, 2.6, 'cream');
    }
    c.finish(g);
  }
  // Pegs with two sacks, an onion string and a garlic braid.
  const p0 = -(a.z0 + 4.85);
  const p1 = -(a.z0 + 3.65);
  const pegs = y.chunk(f, 'west');
  slab(pegs, p1 - p0, 0.08, 0.05, RAIL, (p0 + p1) / 2, 1.42, 0.025);
  for (const [x, sx] of [[p0 + 0.28, 0.2], [p0 + 0.62, 0.17]] as const) {
    lump(pegs, sx, 0.27, 0.14, 'tan', x, 1.08, 0.14, 1);
    slab(pegs, 0.1, 0.05, 0.1, 'oak', x, 1.33, 0.12);
  }
  const strings: [number, PaletteName][] = [[p0 + 0.95, 'clay'], [p0 + 1.2, 'cream']];
  for (const [x, col] of strings) {
    cord(pegs, x, 1.46, 0.9, 0.08, 'tan');
    for (let i = 0; i < 4; i++) lump(pegs, 0.065, 0.06, 0.06, col, x + (i % 2 ? 0.04 : -0.04), 1.32 - i * 0.12, 0.1);
  }
  // K5 Hung high from the wall plate: three pieces picked by the room seed (hungRow; the Low tier drops them).
  if (!hungRow) return;
  const hung = y.chunk(f, 'west');
  hungRowKinds(seed).forEach((kind, i) => hungPiece(hung, -(a.z0 + 3.8 + i * 0.5), kind));
}

/** K5 what can hang from the kitchen's wall plate. */
export type HungKind = 'ham' | 'sausage' | 'fish' | 'chili';
const HUNG_KINDS: readonly HungKind[] = ['ham', 'sausage', 'fish', 'chili'];

/** A small integer hash (pure): the same seed and slot always give the same number. */
function hungHash(seed: number, slot: number): number {
  let h = (Math.imul(seed | 0, 2654435761) ^ Math.imul(slot + 1, 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * K5 HANGING ROW VARIETY (pure): the three pieces on the west wall plate for a room seed. Never the same kind twice in a row and always
 * one ham (the piece that reads as 'kitchen' from far away), so every tavern's row differs a little but never looks random.
 */
export function hungRowKinds(seed: number): HungKind[] {
  const out: HungKind[] = [];
  for (let i = 0; i < 3; i++) {
    const opts = HUNG_KINDS.filter((k) => k !== out[i - 1]);
    out.push(opts[hungHash(seed, i) % opts.length]!);
  }
  if (!out.includes('ham')) out[hungHash(seed, 3) % 2 === 0 ? 0 : 2] = 'ham';
  return out;
}

/** One hung piece at local x, cord up to the plate (y 2.22): a ham, a sausage string, a dried fish or a chili string. */
function hungPiece(c: THREE.Group, x: number, kind: HungKind): void {
  if (kind === 'ham') {
    cord(c, x, 2.22, 2.02, 0.13, 'tan');
    lump(c, 0.12, 0.17, 0.1, 'oak', x, 1.86, 0.13, 1);
    lump(c, 0.08, 0.06, 0.07, 'rose', x, 1.73, 0.15);
    cyl(c, 0.03, 0.03, 0.06, 'cream', x, 2.0, 0.13, 5);
  } else if (kind === 'sausage') {
    for (let i = 0; i < 3; i++) {
      const s = cyl(c, 0.04, 0.04, 0.16, 'rust', x + (i - 1) * 0.12, 1.96 - Math.abs(i - 1) * 0.06, 0.12, 6);
      s.rotation.z = (i - 1) * 0.5;
    }
    slab(c, 0.36, 0.02, 0.02, 'tan', x, 2.14, 0.12);
  } else if (kind === 'fish') {
    // A dried fish hung by the tail: a long silver-grey body, a dark tail fork on top, a small head at the bottom.
    cord(c, x, 2.22, 2.08, 0.12, 'tan');
    lump(c, 0.06, 0.17, 0.04, 'silver', x, 1.9, 0.12);
    lump(c, 0.045, 0.06, 0.035, 'steel', x, 1.73, 0.125);
    for (const s of [-1, 1]) {
      const fin = slab(c, 0.03, 0.08, 0.02, 'steel', x + s * 0.03, 2.04, 0.12);
      fin.rotation.z = s * 0.5;
    }
  } else {
    // A chili string: small red pods tied down a cord (the pegs below already hold the onions and the garlic).
    cord(c, x, 2.22, 1.76, 0.11, 'tan');
    for (let i = 0; i < 5; i++) lump(c, 0.032, 0.06, 0.03, i % 2 ? 'red' : 'crimson', x + (i % 2 ? 0.03 : -0.03), 2.1 - i * 0.075, 0.12);
  }
}
