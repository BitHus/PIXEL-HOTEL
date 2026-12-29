// model-review (dev only, `npm run model-review`): one row per model: the real doll beside it, the model turned 0 / 90 / 180 / 270 degrees in the
// tavern's evening light, the front in neutral light (its true colours), and how it was in an older commit. Six rows a sheet.
import * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { loadPlaygroundFurniture } from '../models/playgroundFurniture.ts';
import { boxOf, doll, dollHigh, loadLate } from './scaleSheet.ts';
import { ruleOf, scaleFault } from './scaleRules.ts';
import { BAD, GOOD, picture, Sheet, SPOT, tile, type LightId } from './shotKit.ts';

const PPU = 112;
const PITCH = 0.42;
export interface ReviewRow { id: string; dolls: number; w: number; h: number; d: number; tris: number; calls: number; rule: string; fault: string }
interface Pic { url: string; w: number; h: number }

/** The model on the floor (or as high as it hangs) with the doll on its left; null when this tree does not know it. */
function scene(id: string, turn: number): { g: THREE.Group; size: THREE.Vector3; top: number; reach: number } | null {
  let o: THREE.Object3D;
  try {
    const t = getFurnitureType(id);
    o = furnitureModel(id, t.w, t.d);
  } catch {
    return null;
  }
  const box = boxOf(o);
  const size = box.getSize(new THREE.Vector3());
  const reach = Math.max(size.x, size.z);
  const pivot = new THREE.Group();
  o.position.sub(new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2));
  pivot.add(o);
  pivot.rotation.y = turn;
  pivot.position.x = 0.5;
  const d = doll();
  d.position.set(0.5 - reach / 2 - 0.45, 0, 0.1);
  const g = new THREE.Group();
  g.position.copy(SPOT);
  g.add(pivot, d);
  g.traverse((m) => { if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true; });
  return { g, size, top: box.max.y, reach };
}

function shot(id: string, turn: number, light: LightId): Pic | null {
  const s = scene(id, turn);
  if (!s) return null;
  const wide = s.reach + 1.35;
  const high = Math.max(1.4, s.top) * Math.cos(PITCH) + (s.reach / 2 + 0.3) * 2 * Math.sin(PITCH) + 0.15;
  const w = Math.round(wide * PPU);
  const h = Math.round(high * PPU);
  const centre = new THREE.Vector3(SPOT.x + 0.5 - 0.42, Math.max(1.4, s.top) / 2, SPOT.z);
  return { url: tile(s.g, { yaw: 0, pitch: PITCH, centre, half: high / 2 }, w, h, { light }).toDataURL(), w, h };
}

/** The fronts of these models in this tree (an older one). */
export async function reviewOld(ids: readonly string[]): Promise<(Pic | null)[]> {
  await Promise.all([loadPlaygroundFurniture(), loadLate(ids)]);
  return ids.map((id) => shot(id, 0, 'tavern'));
}

export async function reviewSheet(ids: readonly string[], old: readonly (Pic | null)[], ref: string): Promise<{ url: string; rows: ReviewRow[] }> {
  await Promise.all([loadPlaygroundFurniture(), loadLate(ids)]);
  const high = dollHigh(doll());
  const rows: ReviewRow[] = [];
  const lines: { pics: { p: Pic; name: string }[]; row: ReviewRow }[] = [];
  ids.forEach((id, i) => {
    const s = scene(id, 0);
    if (!s) throw new Error(`no furniture ${id}`);
    let tris = 0;
    let calls = 0;
    s.g.children[0]!.traverseVisible((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      calls++;
      tris += ((m.geometry as THREE.BufferGeometry).index?.count ?? (m.geometry as THREE.BufferGeometry).getAttribute('position').count) / 3;
    });
    const size = { w: s.size.x, h: s.top, d: s.size.z };
    const row = { id, dolls: s.top / high, ...size, tris, calls, rule: ruleOf(id)?.why ?? '', fault: scaleFault(id, size) ?? '' };
    rows.push(row);
    const pics = [0, 1, 2, 3].map((k) => ({ p: shot(id, (k * Math.PI) / 2, 'tavern')!, name: `${k * 90}` }));
    pics.push({ p: shot(id, 0, 'studio')!, name: 'true colours' });
    if (old[i]) pics.push({ p: old[i]!, name: `old (${ref})` });
    lines.push({ pics, row });
  });
  const LABEL = 24;
  const sheet = new Sheet(Math.max(...lines.map((l) => l.pics.reduce((a, q) => a + q.p.w + 2, 0))), lines.reduce((a, l) => a + Math.max(...l.pics.map((q) => q.p.h)) + LABEL, 0));
  let y = 0;
  for (const { pics, row } of lines) {
    let x = 0;
    for (const { p, name } of pics) {
      sheet.put(await picture(p.url), x, y, name);
      x += p.w + 2;
    }
    y += Math.max(...pics.map((q) => q.p.h)) + LABEL;
    sheet.text(`${row.id}   ${row.dolls.toFixed(2)} dolls high   w ${row.w.toFixed(2)}  d ${row.d.toFixed(2)}   ${Math.round(row.tris)} triangles, ${row.calls} parts   ${row.fault || row.rule}`, 6, y - 7, row.fault ? BAD : row.rule ? GOOD : '#fff6e0', 13);
  }
  return { url: sheet.url(), rows };
}
