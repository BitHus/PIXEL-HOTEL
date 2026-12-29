// scale-sheet (dev only, `npm run scale-sheet`; owner 27 Dec: "just the doll standing in the room with all the objects already helps"):
// the REAL doll in a room between every model, in rows, with the name and the height in dolls under each.
// New furniture and market stalls come in by themselves (they are read from the lists the game uses).
import * as THREE from 'three';
import { FURNITURE_TYPES, guestLook, HOTEL_WALK_SPEED, STALLS, type CellarFixtureId } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { furnitureModel } from '../models.ts';
import { loadPlaygroundFurniture } from '../models/playgroundFurniture.ts';
import { lookOf, ramp4 } from '../people/look3d.ts';
import { ruleOf, scaleFault, type Size } from './scaleRules.ts';
import { BAD, GOOD, Sheet, SPOT, tile, type LightId } from './shotKit.ts';

export interface ScaleRow extends Size { id: string; group: string; dolls: number; rule: string; fault: string }

const FIXTURES: readonly CellarFixtureId[] = ['malting_floor', 'fermenting_vat', 'wine_press', 'great_casks'];

type StallKit = typeof import('../square/stallBake.ts') & typeof import('../square/squareBake.ts');
function stall({ bakeStall, bakedSolid, bakedGlow }: StallKit, id: (typeof STALLS)[number]['id']): THREE.Object3D {
  const g = new THREE.Group();
  const b = bakeStall(id);
  if (b.solid) g.add(new THREE.Mesh(b.solid, bakedSolid));
  if (b.glow) {
    b.glow.setAttribute('aGone', new THREE.BufferAttribute(new Float32Array(b.glow.getAttribute('position').count), 1));
    g.add(new THREE.Mesh(b.glow, bakedGlow));
  }
  return g;
}

/** The beach has no list: the small buildings it exports as (parent, x, z, snow). An older tree may lack some. */
const BEACH = ['nellaStall', 'fishStall', 'netRack', 'smokeHut', 'boathouse', 'keeperCottage'] as const;

interface Entry { id: string; group: string; make: () => THREE.Object3D }
async function entries(): Promise<Entry[]> {
  // An older tree (--old) may not have these files yet: then only its furniture stands there. (A path Vite does not look up beforehand.)
  const load = <T>(file: string): Promise<T | null> => import(/* @vite-ignore */ new URL(file, import.meta.url).href).then((m) => m as T, () => null);
  const beach = (await load<Record<string, (p: THREE.Object3D, x: number, z: number, snow: boolean) => void>>('../beach/beachHouses3d.ts')) ?? {};
  const cellar = await load<typeof import('../models/cellarWork.ts')>('../models/cellarWork.ts');
  const [a, b] = [await load<typeof import('../square/stallBake.ts')>('../square/stallBake.ts'), await load<typeof import('../square/squareBake.ts')>('../square/squareBake.ts')];
  const kit = a && b ? { ...a, ...b } : null;
  return [
    ...FURNITURE_TYPES.filter((t) => !t.wall).map((t) => ({ id: t.id, group: t.onSurface ? 'small' : 'furniture', make: () => furnitureModel(t.id, t.w, t.d) })),
    ...(cellar ? FIXTURES.map((id) => ({ id, group: 'cellar', make: () => cellar.cellarWorkModel(id) })) : []),
    ...(kit ? STALLS.map((s) => ({ id: s.id, group: 'stall', make: () => stall(kit, s.id) })) : []),
    ...BEACH.filter((n) => beach[n]).map((id) => ({ id, group: 'beach', make: () => { const g = new THREE.Group(); beach[id]!(g, 0, 0, false); return g; } })),
  ];
}

/** Pieces whose shape is a file of its own (models/showpieces.ts) are fetched first: otherwise you judge their stand-in blocks. */
export async function loadLate(ids: readonly string[]): Promise<void> {
  const late = await import(/* @vite-ignore */ new URL('../models/showpieces.ts', import.meta.url).href).then((m) => m as typeof import('../models/showpieces.ts'), () => null);
  if (late) await Promise.all(ids.filter((id) => late.SHOWPIECE_IDS.has(id)).map(late.loadShowpiece));
}

/** The size of what you see (a moving part that is hidden at rest does not count). */
export function boxOf(o: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  o.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  // Corner by corner: the box of a turned round lid would come out too wide.
  o.traverseVisible((n) => {
    if (!(n instanceof THREE.Mesh)) return;
    const p = n.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld));
  });
  return box;
}

export function doll(): THREE.Object3D {
  const look = { ...lookOf(guestLook(3)), skin: ramp4('skin') };
  delete look.hat;
  delete look.held;
  const c = new Character(look, { x: 0, y: 0 }, HOTEL_WALK_SPEED, 1);
  let t = 11.3;
  for (let i = 0; i < 30; i++) c.update(1 / 60, (t += 1 / 60));
  return c.root;
}
/** How high the doll stands, in cells (measured on its skinned mesh). */
export function dollHigh(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  let top = 0;
  root.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    o.skeleton.update();
    o.computeBoundingBox();
    top = Math.max(top, o.boundingBox!.clone().applyMatrix4(o.matrixWorld).max.y);
  });
  return top;
}

const PPU = 96;
const ROW_W = 14;
const LABEL = 48;

/** `ids` empty = everything of `groups` (empty = furniture, cellar, stall, beach). `game` = the tilt of the game's camera. */
export async function scaleSheet(ids: readonly string[], groups: readonly string[], light: LightId, game: boolean): Promise<{ url: string; doll: number; rows: ScaleRow[] }> {
  const want = groups.length ? groups : ['furniture', 'cellar', 'stall', 'beach'];
  await loadPlaygroundFurniture();
  const all = await entries();
  const list = ids.length ? ids.flatMap((id) => all.filter((e) => e.id === id)) : all.filter((e) => want.includes(e.group));
  await loadLate(list.map((e) => e.id));
  const high = dollHigh(doll());
  const lines: { h: number; things: { o: THREE.Object3D; x: number; row: ScaleRow }[]; dolls: number[] }[] = [];
  const rows: ScaleRow[] = [];
  let x = ROW_W;
  let sinceDoll = 0;
  for (const e of list) {
    const o = e.make();
    const box = boxOf(o);
    const s = box.getSize(new THREE.Vector3());
    const size: Size = { w: s.x, h: box.max.y, d: s.z };
    const row: ScaleRow = { id: e.id, group: e.group, ...size, dolls: size.h / high, rule: ruleOf(e.id)?.why ?? '', fault: scaleFault(e.id, size) ?? '' };
    rows.push(row);
    const wide = Math.max(1.25, s.x + 0.35);
    // A doll at the start of a row and again after every three things: the eye never has to travel far.
    if (x + wide + (sinceDoll >= 3 ? 1 : 0) > ROW_W) {
      lines.push({ h: 2.1, things: [], dolls: [0.5] });
      x = 1;
      sinceDoll = 0;
    }
    const line = lines[lines.length - 1]!;
    if (sinceDoll >= 3) {
      line.dolls.push(x + 0.5);
      x += 1;
      sinceDoll = 0;
    }
    // Fronts in one line with the doll's feet.
    o.position.set(x + wide / 2 - (box.min.x + box.max.x) / 2, 0, 0.35 - box.max.z);
    line.things.push({ o, x: x + wide / 2, row });
    line.h = Math.max(line.h, size.h + 0.9);
    x += wide;
    sinceDoll++;
  }
  const pitch = game ? ISO_PITCH : 0.3;
  const heights = lines.map((l) => Math.ceil(l.h * PPU * (game ? 1.15 : 1)));
  const sheet = new Sheet(ROW_W * PPU, heights.reduce((a, b) => a + b + LABEL, 0));
  let y = 0;
  lines.forEach((l, i) => {
    const g = new THREE.Group();
    g.position.set(SPOT.x - ROW_W / 2, 0, SPOT.z);
    for (const t of l.things) {
      t.o.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
      g.add(t.o);
    }
    for (const dx of l.dolls) {
      const d = doll();
      d.position.set(dx, 0, 0.1);
      g.add(d);
    }
    const h = heights[i]!;
    const half = h / PPU / 2;
    // The floor line of the row lies a little above the bottom of its picture.
    const centre = new THREE.Vector3(SPOT.x, (half - 0.55) / Math.cos(pitch), SPOT.z);
    sheet.put(tile(g, { yaw: 0, pitch, centre, half }, ROW_W * PPU, h, { light, supersample: 2 }), 0, y);
    for (const t of l.things) {
      const tint = t.row.fault ? BAD : t.row.rule ? GOOD : '#fff6e0';
      const name = t.row.id.slice(0, Math.floor((Math.max(1.25, t.row.w + 0.3) * PPU) / 7));
      sheet.text(name, t.x * PPU - name.length * 3.3, y + h + 17, tint, 12);
      sheet.text(`${t.row.dolls.toFixed(2)} pop`, t.x * PPU - 26, y + h + 35, tint, 13);
    }
    y += h + LABEL;
  });
  return { url: sheet.url(), doll: high, rows };
}
