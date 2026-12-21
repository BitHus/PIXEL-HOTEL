// W2 TAVERN FRONT ON THE LAND (docs/PLAN-WORLD-BLEND.md): a warm timber-and-stone tavern FRONT standing on tavernPlot(g).tavern, original
// code-built geometry (stone footing, plaster walls with timber beams, a tiled gable roof, a chimney, a lit door and lit windows, the sign with
// the tavern's name), plus the placeholder markers of the shaft house plot and the pond plot (a stake and a ground ring; W6 / W7 replace them).
// DRAW CALLS: three in all (ONE vertex-coloured solid mesh with the markers merged in, one emissive glow mesh, one sign plane). The cut-away
// tube (realmChunks withCut) dithers the front away like the land when it stands between the camera and the avatar.
// The placement maths are pure and live in tavernFrontPlan.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { RealmGrid } from '@pixel-hotel/shared';
import { rampHex } from '../core/ramps.ts';
import { hex } from '../kit.ts';
import { matsMesh } from '../room/doorMats3d.ts';
import { frontMat } from './realmDoorMats.ts';
import { withCut, type CutUniforms } from './realmChunks.ts';
import { applyRoofFade, easeRoof } from './roofFade3d.ts';
import { footingHeight, roofOpacity, windowOffsets, type FrontPlan } from './tavernFrontPlan.ts';

const STONE = rampHex('stone');
const WOOD = rampHex('wood');
const BRICK = rampHex('brick');
const PLUM = [hex('orchid'), hex('plum'), hex('night')]; // the tavern's brand roof (title, square, map)
const CRIMSON = [hex('red'), hex('crimson')];
const EMBER = rampHex('ember');

/** Heights (cells) above the base level. */
const PLINTH = 0.3;
const STONE_TOP = 1.2;
const WALL_TOP = 3.3;
const RIDGE = 5.1;
const DOOR_W = 1.2;
const DOOR_H = 2.15;

type Parts = THREE.BufferGeometry[];

function paint(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geo.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** A coloured box centred at (cx, cy, cz), optionally turned about y. */
function box(parts: Parts, w: number, h: number, d: number, cx: number, cy: number, cz: number, color: string, ry = 0): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(cx, cy, cz);
  parts.push(paint(g, color));
}

/** A slab turned about the x axis (the roof planes). */
function slab(parts: Parts, w: number, h: number, d: number, cx: number, cy: number, cz: number, rx: number, color: string): void {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateX(rx);
  g.translate(cx, cy, cz);
  parts.push(paint(g, color));
}

/** A triangle (both faces) with its base from -hw to hw at y0 and its apex at y1, in the xy plane at depth z. */
function triangle(hw: number, y0: number, y1: number, z: number, color: string): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, y0, z, hw, y0, z, 0, y1, z, -hw, y0, z, 0, y1, z, hw, y0, z], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
  return paint(g, color);
}

/** Merges the parts (all with position, normal, uv, color) into one mesh; null when there are none. */
function merged(parts: Parts, material: THREE.Material): THREE.Mesh | null {
  if (parts.length === 0) return null;
  const geo = mergeGeometries(
    parts.map((p) => (p.index ? p.toNonIndexed() : p)),
    false,
  );
  for (const p of parts) p.dispose();
  return geo ? new THREE.Mesh(geo, material) : null;
}

/** The sign: a plank with the tavern's name (canvas texture, nearest filter, the page font). */
export function signTexture(name: string): THREE.CanvasTexture {
  const W = 256;
  const H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = WOOD[2]!;
  g.fillRect(0, 0, W, H);
  g.fillStyle = WOOD[1]!;
  g.fillRect(0, 0, W, 4);
  g.fillRect(0, H - 4, W, 4);
  g.fillRect(0, 0, 4, H);
  g.fillRect(W - 4, 0, 4, H);
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  let size = 30;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${size}px ${font}`;
  const fit = W - 24;
  const w = g.measureText(name).width;
  if (w > fit) {
    size = Math.max(12, Math.floor((size * fit) / w));
    g.font = `bold ${size}px ${font}`;
  }
  g.fillStyle = WOOD[0]!;
  g.fillText(name, W / 2 + 1, H / 2 + 2);
  g.fillStyle = EMBER[4]!;
  g.fillText(name, W / 2, H / 2 + 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

export interface TavernFront {
  group: THREE.Group;
  /** Every frame: the roof fades away while the avatar stands near the building (it would hide the avatar), and back when it leaves. */
  update(feet: { x: number; z: number }, dtS: number): void;
  /** LW7: the lit door and windows' brightness 0..1 (1 = the full glow, the look without the sky clock). */
  setGlow(k: number): void;
  dispose(): void;
}

/** Builds the front + the two plot markers for this land, in world cell coordinates. `name` is the sign text. */
export function createTavernFront(g: RealmGrid, plan: FrontPlan, name: string, cut: CutUniforms): TavernFront {
  const group = new THREE.Group();
  group.name = 'realm-tavern-front';
  const solid: Parts = [];
  const glow: Parts = [];
  /** The roof, ridge, gables and chimney: their own mesh so the roof can fade away while you stand near the tavern (TESTER 3 DEC #2). */
  const roof: Parts = [];
  const W = plan.plot.w;
  const D = plan.plot.d;
  const hw = W / 2;
  const hd = D / 2;
  const y0 = plan.baseY;
  const dx = plan.doorLocalX;
  const fz = hd - 0.2;
  const wallH = WALL_TOP - STONE_TOP;

  // ---- The building, built facing +z (the front at z = +hd) around the origin; turned and moved onto its plot below. ----
  const foot = footingHeight(plan);
  // Footing: reaches down to the lowest ground under the footprint so no gap shows, a little wider than the walls.
  box(solid, W + 0.2, foot + PLINTH, D + 0.2, 0, y0 - foot + (foot + PLINTH) / 2, 0, STONE[1]!);
  box(solid, W - 0.3, STONE_TOP - PLINTH, D - 0.3, 0, y0 + PLINTH + (STONE_TOP - PLINTH) / 2, 0, STONE[2]!);
  box(solid, W - 0.4, wallH, D - 0.4, 0, y0 + STONE_TOP + wallH / 2, 0, WOOD[4]!);
  // Timber: corner posts, a sill beam and a top beam all round, studs every 2 cells on front and back.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(solid, 0.34, WALL_TOP - PLINTH, 0.34, sx * (hw - 0.2), y0 + PLINTH + (WALL_TOP - PLINTH) / 2, sz * (hd - 0.2), WOOD[1]!);
  for (const sz of [-1, 1]) {
    box(solid, W - 0.3, 0.2, 0.12, 0, y0 + STONE_TOP, sz * (fz + 0.02), WOOD[1]!);
    box(solid, W - 0.3, 0.22, 0.12, 0, y0 + WALL_TOP - 0.1, sz * (fz + 0.02), WOOD[1]!);
    for (let x = -hw + 2; x < hw - 1; x += 2) if (Math.abs(x - dx) > 1.9) box(solid, 0.16, wallH, 0.1, x, y0 + STONE_TOP + wallH / 2, sz * (fz + 0.03), WOOD[1]!);
  }
  for (const sx of [-1, 1]) {
    box(solid, 0.12, 0.2, D - 0.3, sx * (hw - 0.22), y0 + STONE_TOP, 0, WOOD[1]!);
    box(solid, 0.12, 0.22, D - 0.3, sx * (hw - 0.22), y0 + WALL_TOP - 0.1, 0, WOOD[1]!);
  }
  // Roof: two tiled planes with an overhang, a ridge beam, plaster gable ends.
  const half = hd + 0.5;
  const rise = RIDGE - WALL_TOP;
  const run = Math.hypot(half, rise);
  const ang = Math.atan2(rise, half);
  for (const s of [-1, 1]) slab(roof, W + 0.8, 0.2, run, 0, y0 + WALL_TOP + rise / 2 + 0.05, s * (half / 2), s * ang, s > 0 ? PLUM[1]! : PLUM[2]!);
  box(roof, W + 0.9, 0.18, 0.28, 0, y0 + RIDGE + 0.08, 0, WOOD[1]!);
  for (const sx of [-1, 1]) {
    const t = triangle(hd - 0.2, y0 + WALL_TOP, y0 + RIDGE - 0.1, 0, WOOD[4]!);
    t.rotateY(Math.PI / 2);
    t.translate(sx * (hw - 0.22), 0, 0);
    roof.push(t);
  }
  // Chimney: stone with a dark cap, back corner.
  box(roof, 0.8, 2.6, 0.8, hw - 1.1, y0 + WALL_TOP + 0.6, -hd + 1.2, STONE[2]!);
  box(roof, 1.0, 0.18, 1.0, hw - 1.1, y0 + WALL_TOP + 1.95, -hd + 1.2, STONE[0]!);
  // Door: timber frame, plank door, step slab.
  box(solid, 0.2, DOOR_H + 0.1, 0.22, dx - DOOR_W / 2 - 0.1, y0 + (DOOR_H + 0.1) / 2, fz + 0.04, WOOD[1]!);
  box(solid, 0.2, DOOR_H + 0.1, 0.22, dx + DOOR_W / 2 + 0.1, y0 + (DOOR_H + 0.1) / 2, fz + 0.04, WOOD[1]!);
  box(solid, DOOR_W + 0.5, 0.22, 0.24, dx, y0 + DOOR_H + 0.1, fz + 0.04, WOOD[1]!);
  box(solid, DOOR_W, DOOR_H, 0.1, dx, y0 + DOOR_H / 2, fz - 0.02, WOOD[2]!);
  for (const k of [-0.3, 0.3]) box(solid, 0.06, DOOR_H - 0.1, 0.04, dx + k, y0 + DOOR_H / 2, fz + 0.04, WOOD[1]!);
  box(solid, DOOR_W + 0.7, 0.14, 0.7, dx, y0 + 0.07, hd + 0.3, STONE[3]!);
  // The lit door: a warm pane high in the door and a warm spill on the step.
  box(glow, 0.7, 0.55, 0.03, dx, y0 + DOOR_H - 0.55, fz + 0.1, EMBER[4]!);
  box(glow, DOOR_W + 0.5, 0.04, 0.55, dx, y0 + 0.17, hd + 0.4, EMBER[3]!);
  // Windows: frame, sill, lit pane, cross bar, shutters.
  for (const x of windowOffsets(W, dx)) {
    box(solid, 1.2, 1.1, 0.14, x, y0 + 2.15, fz + 0.03, WOOD[1]!);
    box(solid, 1.4, 0.12, 0.3, x, y0 + 1.5, fz + 0.1, STONE[3]!);
    box(glow, 0.9, 0.8, 0.04, x, y0 + 2.15, fz + 0.12, EMBER[4]!);
    box(solid, 0.08, 0.84, 0.05, x, y0 + 2.15, fz + 0.15, WOOD[1]!);
    for (const s of [-1, 1]) box(solid, 0.34, 1.0, 0.07, x + s * 0.8, y0 + 2.15, fz + 0.06, BRICK[2]!);
  }
  // 21 Dec BRAND: the ONE crimson banner with a gold hem beside the door (as on the title, the square and the map).
  box(solid, 0.4, 1.0, 0.05, dx + 1.75, y0 + 1.55, fz + 0.1, CRIMSON[1]!);
  box(solid, 0.4, 0.08, 0.06, dx + 1.75, y0 + 1.1, fz + 0.1, EMBER[3]!);
  box(solid, 0.5, 0.06, 0.07, dx + 1.75, y0 + 2.08, fz + 0.1, WOOD[1]!);
  // Lantern posts beside the door.
  for (const s of [-1, 1]) {
    box(solid, 0.1, 1.4, 0.1, dx + s * 1.3, y0 + 1.0, hd + 0.5, WOOD[1]!);
    box(glow, 0.26, 0.3, 0.26, dx + s * 1.3, y0 + 1.7, hd + 0.5, EMBER[3]!);
  }
  // The sign: a board over the door (the textured plane sits just in front of it).
  const signY = y0 + DOOR_H + 0.75;
  box(solid, 3.3, 0.85, 0.12, dx, signY, fz + 0.1, WOOD[1]!);

  // Turn and move the building onto its plot (north side: the front faces -z).
  const place = new THREE.Matrix4().makeRotationY(plan.side === 'north' ? Math.PI : 0).setPosition(plan.plot.x0 + hw, 0, plan.plot.z0 + hd);
  for (const p of [...solid, ...glow, ...roof]) p.applyMatrix4(place);

  // The plot markers are gone: W6 the pond (pondWater3d.ts) and W7 the shaft house (shaftHouse3d.ts) stand on their plots.

  const sMesh = merged(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const rMesh = merged(roof, roofMat);
  const gMesh = merged(glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const tex = signTexture(name);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.78), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(dx, signY, fz + 0.171).applyMatrix4(place);
  if (sMesh) {
    sMesh.castShadow = true;
    sMesh.receiveShadow = true;
    sMesh.name = 'realm-tavern-front-solid';
    group.add(sMesh);
  }
  if (rMesh) {
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    rMesh.name = 'realm-tavern-front-roof';
    group.add(rMesh);
  }
  if (gMesh) group.add(gMesh);
  group.add(sign);
  let roofNow = 1;

  // The cut-away tube fades the front like the land.
  const mats = new Set<THREE.Material>();
  group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m) mats.add(m);
  });
  for (const m of mats) withCut(m, cut, m === sMesh?.material ? 'roof' : false); // ST3-2 (MED-3: 'roof' = full cover): snow on the roof and wall tops only (not the glow or the sign)
  // DOORS D5: the land's door back to the tavern lights like every door (the shared mat material: added after the set above, never disposed
  // here; its geometry goes with the group's traverse in dispose).
  const lightMat = matsMesh([frontMat(plan)]);
  if (lightMat) group.add(lightMat);
  return {
    group,
    update(feet, dtS): void {
      const goal = roofOpacity(plan.plot, feet, plan.side);
      roofNow = easeRoof(roofNow, goal, dtS);
      if (rMesh) applyRoofFade(rMesh, roofMat, roofNow);
    },
    setGlow(k): void {
      if (gMesh) (gMesh.material as THREE.MeshBasicMaterial).color.setScalar(Math.max(0, Math.min(1, k)));
    },
    dispose(): void {
      group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const m of mats) {
        (m as THREE.MeshBasicMaterial).map?.dispose();
        m.dispose();
      }
    },
  };
}
