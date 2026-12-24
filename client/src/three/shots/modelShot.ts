// model-shot (dev only, `npm run model-shot`): one sheet per model: 8 angles, clay, raking light, the outline over the drawing, old beside new,
// phone size, bag icon, the places' own light, the numbers and the geometry check. Pictures judge; the numbers only point.
import * as THREE from 'three';
import { guestLook } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { checkGeometry, findingLine, type GeoOptions } from '../models/geometryCheck.ts';
import { FAMILIES, modelFindings } from '../models/geometryFamilies.ts';
import { lookOf } from '../people/look3d.ts';
import { BAD, canvas, cost, GOOD, LIGHT_NAMES, PHONE_PPU, picture, Sheet, SPOT, tile, WARN, type LightId, type Line, type View } from './shotKit.ts';
import { colourReport, difference, iou, maskOf, outline, sheetMasks, solid, type Mask } from './shotMaths.ts';

export interface ModelRef {
  /** `family:id` (models/geometryFamilies.ts). */
  model?: string;
  /** Or any factory: a file under client/ (from /src/...), its export and its arguments ("$g" = a group to fill). */
  file?: string;
  fn?: string;
  args?: unknown[];
  base?: GeoOptions['base'];
}

async function build(ref: ModelRef): Promise<THREE.Object3D> {
  if (ref.file) {
    const mod = (await import(/* @vite-ignore */ ref.file)) as Record<string, (...a: unknown[]) => unknown>;
    const fn = mod[ref.fn ?? ''];
    if (!fn) throw new Error(`no export ${ref.fn}; there is: ${Object.keys(mod).join(', ')}`);
    const g = new THREE.Group();
    const made = fn(...(ref.args ?? []).map((a) => (a === '$g' ? g : a))) as { root?: THREE.Object3D; group?: THREE.Object3D } | THREE.Object3D | undefined;
    for (const o of [made, (made as { root?: unknown })?.root, (made as { group?: unknown })?.group, g]) if (o instanceof THREE.Object3D) return o;
  }
  const [family = '', id = ''] = (ref.model ?? '').split(':');
  const f = FAMILIES[family];
  if (!f) throw new Error(`unknown family "${family}"; there is: ${Object.keys(FAMILIES).join(' ')} (or use --file and --fn)`);
  if (!f.ids.includes(id)) throw new Error(`unknown ${family} "${id}"; close: ${f.ids.filter((x) => x.includes(id.slice(0, 4))).slice(0, 12).join(' ') || f.ids.slice(0, 20).join(' ')}`);
  return f.build(id);
}
const baseOf = (ref: ModelRef): NonNullable<GeoOptions['base']> => ref.base ?? (ref.model ? FAMILIES[ref.model.split(':')[0]!]!.base(ref.model.split(':')[1]!) : 'floor');

/** The first build on a fresh page (the tool slows the processor 4x). */
export async function modelBuild(ref: ModelRef): Promise<number> {
  if (ref.file) await import(/* @vite-ignore */ ref.file);
  const t = performance.now();
  await build(ref);
  return performance.now() - t;
}

/** Which file and function make it (outermost first): the tool asks git for the version before the last change there. Fresh page only. */
export async function modelTrace(ref: ModelRef): Promise<{ file: string; fn: string }[]> {
  const seen = new Map<string, { file: string; fn: string }>();
  const add = THREE.Object3D.prototype.add;
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = 40;
  THREE.Object3D.prototype.add = function (...o) {
    for (const row of (new Error().stack ?? '').split('\n').reverse()) {
      const m = /at (?:Object\.|new )?([\w$.]+) .*?(\/src\/three\/[^?:]+\.ts)/.exec(row);
      if (m && !/\/shots\/|\/three\/models\.ts|\/models\/(common|geometryFamilies|softBake)\.ts|createMob\.ts|\/kit\.ts/.test(m[2]!)) {
        const hit = { file: `client${m[2]}`, fn: m[1]! };
        if (!seen.has(hit.file + hit.fn)) seen.set(hit.file + hit.fn, hit);
        break;
      }
    }
    return add.apply(this, o);
  };
  try {
    await build(ref);
  } finally {
    THREE.Object3D.prototype.add = add;
    Error.stackTraceLimit = limit;
  }
  return [...seen.values()];
}

interface Frame { half: number; y: number }
/** One size for every angle: the model's box, seen from anywhere. */
function frameOf(root: THREE.Object3D): Frame {
  const b = new THREE.Box3().setFromObject(root);
  const wide = Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z));
  return { half: Math.max((b.max.y - b.min.y) * 0.5 * Math.cos(ISO_PITCH) + wide * Math.sin(ISO_PITCH), wide * 0.86) * 1.08, y: (b.min.y + b.max.y) / 2 };
}
const see = (f: Frame, yaw: number, pitch = ISO_PITCH, k = 1): View => ({ yaw, pitch, half: f.half * k, centre: SPOT.clone().setY(f.y) });
const deg = (d: number): number => (d * Math.PI) / 180;

/** The model on SPOT inside a holder, so its own place (a held tool's grip) stays as it is. */
function stand(root: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(SPOT);
  g.add(root);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}
function doll(): Character {
  const look = lookOf(guestLook(3));
  delete look.held;
  delete look.hat;
  const c = new Character(look, { x: 0, y: 0 }, 0, 1);
  for (let i = 0; i < 30; i++) c.update(1 / 30, i / 30);
  return c;
}
/** As small as on a phone: 1 px = 1 CSS px at zoom 1, the doll beside it. */
function phoneTile(root: THREE.Object3D, w: number, h: number, light: LightId, zoom: number): HTMLCanvasElement {
  const g = new THREE.Group();
  const inner = root.children[0]!;
  const b = new THREE.Box3().setFromObject(inner);
  const d = doll().root;
  const side = new THREE.Vector3(Math.cos(ISO_YAW0), 0, -Math.sin(ISO_YAW0));
  g.add(d);
  root.add(g);
  g.position.copy(side).multiplyScalar(-(Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 0.45));
  const at = SPOT.clone().addScaledVector(side, -0.5).setY(0.6);
  const c = tile(root, { yaw: ISO_YAW0, pitch: ISO_PITCH, centre: at, half: h / 2 / (PHONE_PPU * zoom) }, w, h, { light, supersample: 1 });
  root.remove(g);
  return c;
}

/** A short fingerprint of shape and colour: equal = the same picture. */
function print(root: THREE.Object3D): string {
  const f = frameOf(root);
  const c = tile(stand(root), see(f, ISO_YAW0), 128, 128, { light: 'flat', supersample: 1 });
  const d = c.getContext('2d')!.getImageData(0, 0, 128, 128).data;
  let h = 7;
  for (const v of d) h = (Math.imul(h, 31) + (v >> 3)) | 0;
  return `${h}:${f.half.toFixed(3)}`;
}

export interface OldShot { ref: string; print: string; near: string; phone: string; tris: number; calls: number }
const NEAR_W = 300;
const ROW3_H = 270;
/** Runs in the OLD tree's page, with the new one's frame. */
export async function modelOld(ref: ModelRef, f: Frame, light: LightId, zoom: number, name: string): Promise<OldShot> {
  const raw = await build(ref);
  const p = print(raw);
  const g = stand(raw);
  return { ref: name, print: p, near: tile(g, see(f, ISO_YAW0), NEAR_W, ROW3_H, { light: 'studio' }).toDataURL(), phone: phoneTile(g, 180, ROW3_H, light, zoom).toDataURL(), ...cost(g, see(f, ISO_YAW0)) };
}

export interface SheetIn {
  ref: ModelRef;
  name: string;
  buildMs: number;
  light: LightId;
  zoom: number;
  budget: { tris: number; calls: number; ms: number };
  /** The cut-out of the design sheet with its views side by side, and which views. */
  crop?: string;
  views: string[];
  icons: { name: string; url: string }[];
  old?: OldShot;
  note?: string;
}
export interface SheetOut { png: string; lines: Line[]; bad: number }

export async function modelFrame(ref: ModelRef): Promise<{ frame: Frame; print: string }> {
  const m = await build(ref);
  return { frame: frameOf(m), print: print(m) };
}

const VIEW_YAW: Readonly<Record<string, number>> = { front: 0, side: 90, back: 180 };
const VIEW_NAME: Readonly<Record<string, string>> = { front: 'voor', side: 'zij', back: 'achter', top: 'boven' };

function overlay(part: { mask: Mask; img: HTMLCanvasElement }, root: THREE.Object3D, f: Frame, view: string, w: number, h: number): { c: HTMLCanvasElement; iou: number; wide: number } {
  const v = view === 'top' ? see(f, 0, deg(89.9)) : see(f, deg(VIEW_YAW[view] ?? 0), 0);
  const shot = tile(root, v, 512, 512, { light: 'mask', supersample: 1 });
  const mine = solid(maskOf(shot, (r) => r > 128));
  const fit = iou(part.mask, mine, view === 'side');
  // The drawing at the size of the tile, the model's outline over it at the same height.
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f3f1';
  g.fillRect(0, 0, w, h);
  const k = Math.min((h - 40) / part.mask.h, (w - 24) / Math.max(part.mask.w, (mine.w / mine.h) * part.mask.h));
  const x0 = (w - part.mask.w * k) / 2;
  const y0 = h - 12 - part.mask.h * k;
  g.globalAlpha = 0.75;
  g.drawImage(part.img, part.mask.x, part.mask.y, part.mask.w, part.mask.h, x0, y0, part.mask.w * k, part.mask.h * k);
  g.globalAlpha = 1;
  const [pw, ph] = [Math.round(part.mask.w * k), Math.round(part.mask.h * k)];
  g.drawImage(difference(part.mask, mine, pw, ph, fit, 30), x0 - 30, y0);
  const big = outline(mine, Math.round((mine.w / mine.h) * part.mask.h * k), Math.round(part.mask.h * k), fit.flip, '#e0007a');
  g.drawImage(big, x0 + fit.dx * part.mask.h * k - 2, y0 - 2);
  return { c, iou: fit.iou, wide: mine.w / mine.h / (part.mask.w / part.mask.h) };
}

export async function modelSheet(o: SheetIn): Promise<SheetOut> {
  const raw = await build(o.ref);
  const f = frameOf(raw);
  const base = baseOf(o.ref);
  const [fam = '', id = ''] = (o.ref.model ?? '').split(':');
  const found = o.ref.model ? modelFindings(fam, id) : checkGeometry(raw, { base });
  const root = stand(raw);
  const W = 1600;
  const S = new Sheet(W, 1700);
  const lines: Line[] = [];
  let bad = 0;
  const say = (text: string, ok: boolean, soft = false): void => {
    if (!ok) bad++;
    lines.push({ text: `${ok ? 'ok ' : soft ? 'let op ' : 'FOUT '} ${text}`, color: ok ? GOOD : soft ? WARN : BAD });
  };
  S.text(`model-shot  ${o.name}`, 14, 30, '#ffd98a', 22);
  if (o.note) S.text(o.note, 620, 30, '#c0cbdc', 14);

  // 1. eight angles in neutral light
  let y = 44;
  for (let i = 0; i < 8; i++) S.put(tile(root, see(f, ISO_YAW0 + deg(i * 45)), 398, 320, { light: 'studio' }), (i % 4) * 400 + 1, y + Math.floor(i / 4) * 322, `${i * 45} graden`);
  // 2. clay and raking light
  y += 646;
  ([['voor', 0, 8], ['zij', 90, 8], ['achter', 180, 8], ['boven', 20, 62]] as const).forEach(([n, a, p], i) => S.put(tile(root, see(f, deg(a), deg(p)), 265, 240, { light: 'studio', clay: true }), i * 267 + 1, y, `klei ${n}`));
  (['left', 'top'] as const).forEach((rake, i) => S.put(tile(root, see(f, deg(20), deg(12)), 265, 240, { light: 'rake', clay: true, rake }), (4 + i) * 267 + 1, y, `scheerlicht ${rake === 'left' ? 'van opzij' : 'van boven'}`));
  // 3. the outline over the drawing, then the places' own light
  y += 244;
  if (o.crop) {
    const parts = await sheetMasks(o.crop, o.views.length);
    if (parts.length < o.views.length) say(`uitsnede: ${parts.length} van ${o.views.length} aanzichten gevonden; ruimer of krapper snijden, zonder tekst erin`, false);
    parts.forEach((p, i) => {
      const view = o.views[i]!;
      const r = overlay(p, root, f, view, 265, 270);
      const color = r.iou >= 0.9 ? '#2f7d1a' : r.iou >= 0.8 ? '#b06000' : '#c00020';
      S.put(r.c, i * 267 + 1, y);
      S.g.fillStyle = color;
      S.g.fillRect(i * 267 + 1, y, 265, 22);
      S.text(`${VIEW_NAME[view] ?? view}: overlap ${r.iou.toFixed(2)}  breedte x${r.wide.toFixed(2)}`, i * 267 + 7, y + 16, '#ffffff', 13);
      say(`omtrek ${VIEW_NAME[view] ?? view}: overlap ${r.iou.toFixed(2)} (doel 0,90)`, r.iou >= 0.9, r.iou >= 0.8);
    });
  } else S.lines([{ text: 'Geen blad meegegeven: --sheet=<plaatje> --crop=x,y,b,h legt de omtrek over de tekening (blauw = alleen de tekening, roze = alleen ons model).', color: '#8b93b0' }], 14, y + 40, 700);
  (['tavern', 'day', 'crypt'] as const).forEach((l, i) => S.put(tile(root, see(f, ISO_YAW0, ISO_PITCH, 1.15), 265, 270, { light: l }), (3 + i) * 267 + 1, y, LIGHT_NAMES[l]));

  // 4. old beside new, phone size, icon, numbers
  y += 274;
  S.put(tile(root, see(f, ISO_YAW0), NEAR_W, ROW3_H, { light: 'studio' }), 1 + (o.old ? NEAR_W + 2 : 0), y, 'nieuw');
  if (o.old) S.put(await picture(o.old.near), 1, y, `oud (${o.old.ref})`);
  let x = (o.old ? 2 : 1) * (NEAR_W + 2) + 1;
  if (o.old) {
    S.put(await picture(o.old.phone), x, y, 'oud, telefoon 1:1');
    x += 182;
  }
  S.put(phoneTile(root, 180, ROW3_H, o.light, o.zoom), x, y, 'nieuw, telefoon 1:1');
  x += 190;
  let iy = y;
  for (const ic of o.icons) {
    const im = await picture(ic.url);
    S.g.fillStyle = '#2f3450';
    S.g.fillRect(x, iy, 200, 132);
    S.g.imageSmoothingEnabled = false;
    const k = Math.max(1, Math.floor(96 / im.width));
    S.g.drawImage(im, x + 8, iy + 56 - im.height / 2);
    S.g.drawImage(im, x + 60, iy + 26, im.width * k, im.height * k);
    S.g.imageSmoothingEnabled = true;
    S.text(`${ic.name} ${im.width}px`, x + 6, iy + 16, '#fff6e0', 13);
    iy += 136;
  }
  if (!o.icons.length) S.text('geen tasicoon', x + 6, y + 20, '#8b93b0', 13);

  const n = cost(root, see(f, ISO_YAW0));
  const was = (k: 'tris' | 'calls'): string => (o.old ? `, was ${o.old[k]}` : '');
  say(`${n.tris} driehoeken (grens ${o.budget.tris}${was('tris')})`, n.tris <= o.budget.tris);
  say(`${n.calls} tekenopdrachten (grens ${o.budget.calls}${was('calls')})`, n.calls <= o.budget.calls);
  say(`eerste keer bouwen ${o.buildMs.toFixed(0)} ms, processor 4x trager (grens ${o.budget.ms})`, o.buildMs <= o.budget.ms);
  const shots = [0, 90, 180, 270].map((a) => tile(root, see(f, ISO_YAW0 + deg(a)), 96, 96, { light: 'flat', supersample: 1, background: '#ff00ff' }));
  const col = colourReport(shots);
  say(`gloed: ${Math.round(col.warm * 100)}% geel/oranje, gemiddeld ${col.mean}`, col.warm <= 0.8, true);
  say(`${col.tones.length} kleuren uit elkaar te houden${col.close ? `; te dicht bij elkaar: ${col.close[0]} en ${col.close[1]}` : ''}`, col.tones.length >= 3 && !col.close, true);
  if (found.length) for (const q of found.slice(0, 5)) say(`model-check ${findingLine(q)}`, false);
  else say('model-check: niets los, open, flikkerend of onder de vloer', true);
  if (found.length > 5) lines.push({ text: `   ... en nog ${found.length - 5}`, color: BAD });

  // the plain colours, as wide as their share
  const y2 = y + ROW3_H + 14;
  let bx = 14;
  for (const t of col.tones) {
    const bw = Math.max(26, t.share * 600);
    S.g.fillStyle = t.hex;
    S.g.fillRect(bx, y2, bw, 30);
    S.text(`${Math.round(t.share * 100)}%`, bx + 3, y2 + 46, '#c0cbdc', 12);
    bx += bw + 3;
  }
  S.text('kale kleuren (zonder licht)', bx + 10, y2 + 20, '#8b93b0', 13);
  const end = S.lines(lines, x + 212, y + 18, W - x - 226, 14);
  const h = Math.ceil(Math.max(end, y2 + 56));
  const cut = canvas(W, Math.min(h, S.c.height));
  cut.getContext('2d')!.drawImage(S.c, 0, 0);
  return { png: cut.toDataURL('image/png'), lines, bad };
}
