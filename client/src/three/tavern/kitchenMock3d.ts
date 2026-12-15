// KITCHEN 15 DEC (artist): draws a kitchenMock.ts layout as a BOX MOCK in the live tavern, behind the URL word ?kitmock (=apart, the
// default, or =compact). URL words count only on the dev server and local hosts (api/pageQuery.ts), so the live site never shows it.
// LOOK ONLY: while it shows, the real room (floor, walls, furniture) and the guests are hidden and these shapes stand on the same
// cells; the rules, the nav grid and the save are untouched (the avatar still walks the real room's grid).
// Polish after the owner's 15 Dec look (docs/RESEARCH-KITCHEN-POLISH-15DEC.md items 1, 2, 3, 4, 8, 10): three floors (hall planks,
// kitchen pale tile, brewhouse cool cobble) + a runner mat on the staff strip; one light TINT per zone as flat glow pools (no real
// lights); the brewhouse has its own face (big vat, lying casks, grain sacks, no hood); the pass (hatch) is a lit shelf with plates;
// hip-high rails with a swing gate; worn lanes = the proven routes of kitchenMock.mockRoutes. Built once on first show; dev only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { MOCK_COLS, MOCK_ROWS, centreOf, cellsOf, mockRoutes, thingAt, wallBetween, zoneAt, type MockLayout, type RouteKind } from './kitchenMock.ts';

/** Floor tones per zone (two, for planks / tiles / cobble) and the worn-lane tone. */
const FLOOR: Record<string, [PaletteName, PaletteName]> = { '.': ['oak', 'tan'], s: ['crimson', 'red'], w: ['slate', 'dusk'], k: ['cream', 'sand'] };
const LANE: Partial<Record<RouteKind, PaletteName>> = { guest: 'butter', serve: 'butter', brew: 'silver', cook: 'white' };
/** Wall colour by the group on its floor side. */
const WALL: Record<string, PaletteName> = { hall: 'cream', brew: 'walnut', kitchen: 'sand' };
const WALL_H = 0.7;
const DOOR: Record<string, PaletteName> = { D: 'forest', U: 'sky', C: 'plum', G: 'lime' };

type V3 = [number, number, number];
interface Part { p: V3; s: V3; c: PaletteName; rx?: number; rz?: number }

/** Shapes of one geometry collected and turned into ONE instanced mesh (one draw call). */
class Batch {
  readonly list: Part[] = [];
  /** A part standing on y (p = bottom centre). */
  add(x: number, y: number, z: number, sx: number, sy: number, sz: number, c: PaletteName, rx = 0, rz = 0): void {
    this.list.push({ p: [x, y + sy / 2, z], s: [sx, sy, sz], c, rx, rz });
  }
  mesh(geo: THREE.BufferGeometry, material: THREE.Material, shadow = true): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, this.list.length));
    this.list.forEach((b, i) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.rx ?? 0, 0, b.rz ?? 0));
      m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(...b.p), q, new THREE.Vector3(...b.s)));
      m.setColorAt(i, new THREE.Color(hex(b.c)));
    });
    m.count = this.list.length;
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.raycast = () => {};
    return m;
  }
}

function signSprite(text: string, color: PaletteName, scale = 1): THREE.Sprite {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  g.fillStyle = hex('ink');
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = hex(color);
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 58);
  g.fillStyle = hex('cream');
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font').trim();
  g.font = `bold ${text.length > 12 ? 24 : 30}px ${font ? `${font}, ` : ''}sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(2.4 * scale, 0.6 * scale, 1);
  s.renderOrder = 10;
  return s;
}

/** The mock group for one layout. */
export function buildKitchenMock(m: MockLayout): THREE.Group {
  const root = new THREE.Group();
  root.name = `kitmock-${m.id}`;
  const solid = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const lit = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.45 });
  const boxes = new Batch();
  const cyls = new Batch();
  const glowBoxes = new Batch();
  const pools = new Batch();
  const routes = mockRoutes(m);
  const lane = new Map<string, PaletteName>();
  for (const r of routes) for (const p of r.cells ?? []) if (LANE[r.kind] && !lane.has(`${p.c},${p.r}`)) lane.set(`${p.c},${p.r}`, LANE[r.kind]!);
  const groupOf = (c: number, r: number): string => m.groups[zoneAt(m, c, r)] ?? 'hall';
  const hash = (c: number, r: number): number => ((c * 73856093) ^ (r * 19349663)) >>> 0;

  for (let r = 0; r < MOCK_ROWS; r++) for (let c = 0; c < MOCK_COLS; c++) {
    const z = zoneAt(m, c, r);
    if (z === ' ') continue;
    const [a, b] = FLOOR[z] ?? FLOOR['.']!;
    if (z === 'k') boxes.add(c + 0.5, -0.08, r + 0.5, 0.97, 0.08, 0.97, (c + r) % 2 ? b : a); // pale tile checker
    else if (z === 'w') for (const [ox, oz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) {
      boxes.add(c + 0.5 + ox, -0.08, r + 0.5 + oz, 0.44, 0.08 + (hash(c * 2 + ox * 4, r) % 3) * 0.01, 0.44, hash(c + ox * 8, r + oz * 8) % 3 ? a : b); // cobble
    } else if (z === 's') {
      boxes.add(c + 0.5, -0.08, r + 0.5, 1, 0.08, 1, 'walnut');
      boxes.add(c + 0.5, 0, r + 0.5, 1, 0.015, 0.72, r % 2 ? a : b); // the runner mat
    } else for (const [oz, w] of [[-0.25, 0.48], [0.25, 0.48]] as const) {
      boxes.add(c + 0.5, -0.08, r + 0.5 + oz, 0.99, 0.08, w, hash(c, r * 2 + oz * 4) % 4 ? a : b); // planks
    }
    const worn = lane.get(`${c},${r}`);
    if (worn) boxes.add(c + 0.5, 0.0, r + 0.5, 0.42, 0.02, 0.42, worn);
    // Walls: on the right and bottom edges of this cell, and on left / top edges that face no floor.
    for (const [dc, dr] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
      const nz = zoneAt(m, c + dc, r + dr);
      if ((dc < 0 || dr < 0) && nz !== ' ') continue;
      const ex = c + 0.5 + dc * 0.5;
      const ez = r + 0.5 + dr * 0.5;
      const along = dc === 0;
      if (!wallBetween(m, c, r, dc, dr)) {
        const t = thingAt(m, c, r);
        if (nz === ' ' && DOOR[t]) {
          for (const s of [-0.45, 0.45]) boxes.add(ex + (along ? s : 0), 0, ez + (along ? 0 : s), 0.12, 1.7, 0.12, DOOR[t]);
          boxes.add(ex, 1.6, ez, along ? 1 : 0.14, 0.12, along ? 0.14 : 1, DOOR[t]);
          boxes.add(ex, 0, ez + (along ? -dr * 0.4 : 0), along ? 0.9 : 0.5, 0.02, along ? 0.5 : 0.9, 'rust'); // welcome mat
        }
        continue;
      }
      const side = nz === ' ' ? groupOf(c, r) : groupOf(c, r) === 'hall' ? groupOf(c + dc, r + dr) : groupOf(c, r);
      boxes.add(ex, 0, ez, along ? 1.06 : 0.12, WALL_H, along ? 0.12 : 1.06, WALL[side] ?? 'cream');
      boxes.add(ex, WALL_H, ez, along ? 1.06 : 0.16, 0.06, along ? 0.16 : 1.06, 'walnut');
    }
    drawThing(m, c, r, boxes, cyls, glowBoxes);
  }

  // One light TINT per zone: flat glow pools on the floor, no real lights (kitchen hot, brewhouse cool green-gold, hall amber,
  // the bar the brightest, the pass a bright strip).
  const pool = (x: number, z: number, w: number, d: number, c: PaletteName): void => pools.add(x, 0.03, z, w, 0.005, d, c);
  const at = (ch: string, zone: string): { x: number; z: number } | null => centreOf(m, ch, zone);
  const stove = at('S', 'k');
  if (stove) pool(stove.x, stove.z + 1.6, 4.2, 2.6, 'orange');
  const vat = at('B', 'w');
  if (vat) pool(vat.x + 0.6, vat.z + 1.4, 3.2, 2.6, 'lime');
  const bar = at('=', '*');
  if (bar) pool(bar.x, bar.z, 7.5, 2.4, 'butter');
  for (const t of cellsOf(m, 't')) pool(t.c + 0.5, t.r + 0.5, 2.4, 1.6, 'gold');
  const fire = at('F', '.');
  if (fire) pool(fire.x + 1.2, fire.z, 2.4, 2.8, 'orange');
  const poolMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  root.add(boxes.mesh(unit, solid), cyls.mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), solid), glowBoxes.mesh(unit, lit, false), pools.mesh(unit, poolMat, false));

  // The goods flow: a raised dotted chain station to station (cook red, brew blue), a numbered sign at each station.
  const dots = new Batch();
  const STEP_NAME: Record<string, string> = { A: 'store', P: 'prep', S: 'cook', H: 'pass', T: 'taps', B: 'brew', K: 'casks' };
  for (const f of m.flows) {
    const pts = f.steps.map(([ch, zone]) => at(ch, zone));
    const col: PaletteName = f.kind === 'cook' ? 'red' : 'sky';
    pts.forEach((p, i) => {
      if (!p) return;
      const ch = f.steps[i]![0];
      if (ch !== 'T') {
        const sp = signSprite(`${i + 1} ${STEP_NAME[ch] ?? ch}`, col, 0.8);
        sp.position.set(p.x, 2.15, p.z);
        root.add(sp);
      }
      const q = pts[i + 1];
      if (!q) return;
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      for (let d = 0.35; d < len - 0.2; d += 0.34) dots.add(p.x + ((q.x - p.x) * d) / len, 1.9, p.z + ((q.z - p.z) * d) / len, 0.11, 0.11, 0.11, col);
    });
  }
  if (dots.list.length) root.add(dots.mesh(unit, lit, false));
  // Zone signs over the middle of each zone.
  const zoneSign = (z: string, text: string, c: PaletteName, dy = 0): void => {
    let sx = 0;
    let sz = 0;
    let n = 0;
    for (let r = 0; r < MOCK_ROWS; r++) for (let cc = 0; cc < MOCK_COLS; cc++) if (zoneAt(m, cc, r) === z) { sx += cc + 0.5; sz += r + 0.5; n++; }
    if (!n) return;
    const sp = signSprite(text, c, 1.25);
    sp.position.set(sx / n, 3.7 + dy, sz / n);
    root.add(sp);
  };
  zoneSign('k', 'KITCHEN', 'red');
  zoneSign('w', 'BREWHOUSE', 'sky');
  zoneSign('.', 'HALL (guests)', 'green', 0.6);
  zoneSign('s', 'STAFF ONLY', 'gold', -0.6);
  return root;
}

/** One cell's thing as a few boxes / cylinders. */
function drawThing(m: MockLayout, c: number, r: number, box: Batch, cyl: Batch, glow: Batch): void {
  const x = c + 0.5;
  const z = r + 0.5;
  const t = thingAt(m, c, r);
  const left = (ch: string): boolean => thingAt(m, c - 1, r) === ch;
  const right = (ch: string): boolean => thingAt(m, c + 1, r) === ch;
  switch (t) {
    case '=': case 'R': case 'T':
      box.add(x, 0, z, 1.0, 0.85, 0.8, 'walnut');
      box.add(x, 0.85, z, 1.04, 0.1, 0.9, 'oak');
      if (t === 'R') { box.add(x, 0.95, z, 0.45, 0.3, 0.35, 'gold'); glow.add(x, 1.9, z, 0.18, 0.22, 0.18, 'butter'); box.add(x, 2.12, z, 0.03, 0.9, 0.03, 'ink'); }
      if (t === 'T') { box.add(x, 0.95, z - 0.15, 0.5, 0.18, 0.3, 'rust'); for (const o of [-0.12, 0.12]) box.add(x + o, 1.13, z - 0.15, 0.07, 0.38, 0.07, 'gold'); }
      return;
    case 'B': // ONE big copper vat over two cells: drawn from its left cell, banded, with a lid and a pipe to the wall
      if (left('B')) return;
      cyl.add(x + 0.5, 0, z, 1.7, 1.35, 1.5, 'orange');
      for (const y of [0.25, 0.95]) cyl.add(x + 0.5, y, z, 1.74, 0.08, 1.54, 'rust');
      cyl.add(x + 0.5, 1.35, z, 1.3, 0.12, 1.15, 'clay');
      box.add(x + 0.5, 1.4, z - 0.6, 0.12, 0.12, 0.8, 'silver');
      return;
    case 'K': // casks lying on a rack, 2 + 1 stacked
      box.add(x, 0, z, 0.95, 0.15, 0.9, 'walnut');
      cyl.add(x, 0.15, z, 0.55, 0.85, 0.55, 'oak', 0, Math.PI / 2);
      if (!left('K')) cyl.add(x + 0.5, 0.62, z, 0.5, 0.8, 0.5, 'oak', 0, Math.PI / 2);
      return;
    case 'A': // grain / crop sacks
      cyl.add(x - 0.18, 0, z, 0.5, 0.55, 0.45, 'sand');
      cyl.add(x + 0.2, 0, z + 0.1, 0.46, 0.48, 0.42, 'tan');
      if (zoneAt(m, c, r) === 'k') box.add(x, 0, z - 0.3, 0.8, 0.4, 0.3, 'oak'); // the pantry crate
      return;
    case 'S': // the stove with a hood: the kitchen's silhouette (drawn from its left cell)
      if (left('S')) return;
      box.add(x + 0.5, 0, z, 1.9, 0.9, 0.9, 'ink');
      glow.add(x + 0.5, 0.25, z + 0.46, 1.2, 0.3, 0.02, 'orange');
      box.add(x + 0.5, 0.9, z, 1.94, 0.08, 0.94, 'slate');
      box.add(x + 0.5, 1.55, z - 0.1, 2.1, 0.35, 1.0, 'clay');
      box.add(x + 0.5, 1.9, z - 0.25, 0.6, 1.0, 0.5, 'rust');
      return;
    case 'P':
      box.add(x, 0, z, 0.9, 0.78, 0.8, 'oak');
      box.add(x, 0.78, z, 0.95, 0.07, 0.85, 'cream');
      if (!right('P')) box.add(x - 0.1, 0.85, z, 0.4, 0.06, 0.3, 'walnut'); // chopping board
      return;
    case 'H': // THE PASS: a lit shelf with plates under a red awning
      box.add(x, 0, z, 1.0, 0.9, 0.6, 'walnut');
      glow.add(x, 0.9, z, 1.0, 0.06, 0.66, 'butter');
      for (const o of [-0.22, 0.22]) cyl.add(x + o, 0.96, z + 0.05, 0.32, 0.04, 0.32, 'white');
      box.add(x, 1.75, z + 0.25, 1.06, 0.06, 0.5, 'red', -0.35);
      return;
    case 'F': // the hall's fireplace: brick body, walnut mantel, a wide fire mouth facing the room, chimney
      box.add(x - 0.05, 0, z, 0.8, 1.15, 0.98, 'clay');
      box.add(x + 0.05, 1.15, z, 0.95, 0.1, 1.04, 'walnut');
      glow.add(x + 0.36, 0.08, z, 0.06, 0.62, 0.7, 'orange');
      if (thingAt(m, c, r - 1) !== 'F') box.add(x - 0.1, 1.25, z + 0.5, 0.5, 1.3, 0.8, 'rust');
      return;
    case 't':
      box.add(x, 0, z, 0.14, 0.6, 0.14, 'walnut');
      box.add(x, 0.6, z, 0.95, 0.08, 0.8, 'oak');
      glow.add(x, 0.68, z, 0.08, 0.14, 0.08, 'butter'); // candle
      return;
    case 'o':
      box.add(x, 0, z, 0.42, 0.4, 0.42, 'walnut');
      return;
    case '|': { // hip-high rail: post + top bar toward its rail / bar neighbours
      box.add(x, 0, z, 0.12, 0.62, 0.12, 'walnut');
      box.add(x, 0.62, z, 0.18, 0.07, 1.0, 'oak');
      return;
    }
    case 'g': { // a swing gate (leaf half open) on a mat
      box.add(x, 0, z, 0.9, 0.015, 0.9, 'gold');
      box.add(x - 0.45, 0, z, 0.1, 0.7, 0.1, 'walnut');
      const leaf = new THREE.Vector3(0.45, 0, 0.3);
      box.add(x - 0.45 + leaf.x / 2, 0.15, z + leaf.z / 2, 0.55, 0.45, 0.05, 'oak');
      return;
    }
    default:
  }
}

/**
 * Shows the mock while the tavern is the room on screen. Meanwhile EVERY other scene object but the lights and `keep` (the avatar) is
 * hidden: the real room, guests, garland, claw, marks. Leaving the tavern brings the real room back; the tavern extras are left to
 * their own code (they may stay hidden until a reload: dev tool only).
 */
export class KitchenMock3d {
  private group: THREE.Group | null = null;
  private on = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly view: RoomView3d,
    private readonly layout: MockLayout,
    private readonly keep: () => readonly THREE.Object3D[],
  ) {}

  /** Call every frame. */
  update(): void {
    const want = this.view.room.kind === 'shop';
    if (want && !this.group) {
      this.group = buildKitchenMock(this.layout);
      this.scene.add(this.group);
    }
    if (this.group) this.group.visible = want;
    if (want) {
      const keep = new Set(this.keep());
      for (const o of this.scene.children) if (o !== this.group && !keep.has(o) && !(o as THREE.Light).isLight) o.visible = false;
    } else if (this.on) this.view.group.visible = true;
    this.on = want;
  }
}
