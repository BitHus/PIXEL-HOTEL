// The parts every blocky look has: head, ears, nose, cheeks, the face (eyes, joy arcs, four mouths on their own
// bones for blink and moods) and the two mittens. Limbs are drawn by the clothes (skin where bare), so nothing is drawn twice.
import * as THREE from 'three';
import type { Look } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { DOLL_BROWS, dollFace, faceLines, headFrontZ, HEAD_BOTTOM } from './proportions.ts';
import { shell, type Ring } from './clothKit.ts';
import { curve, flatPoly, oval } from './shapes.ts';

const cutHeads = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** A head without what lies higher than y (from its middle): under a low hat the crown is never seen, and both ride on the head bone. */
function withoutCrown(geo: THREE.BufferGeometry, y: number): THREE.BufferGeometry {
  let g = cutHeads.get(geo);
  if (!g) {
    const [pos, nor] = [geo.getAttribute('position'), geo.getAttribute('normal')];
    const keep = Array.from({ length: pos.count }, (_, k) => k).filter((k) => { const i = k - (k % 3); return Math.min(pos.getY(i), pos.getY(i + 1), pos.getY(i + 2)) < y; });
    const take = (a: typeof pos): THREE.Float32BufferAttribute => new THREE.Float32BufferAttribute(keep.flatMap((k) => [a.getX(k), a.getY(k), a.getZ(k)]), 3);
    g = new THREE.BufferGeometry().setAttribute('position', take(pos)).setAttribute('normal', take(nor));
    cutHeads.set(geo, g);
  }
  return g;
}

/** The doll face: a plain head, two round dot eyes with one glint, a small blush, a tiny mouth. No nose, no ears. */
function buildDollFace(f: BlockyBuilder, L: Look): void {
  const P = f.P;
  const F = faceLines(P);
  const D = dollFace(P);
  const k = D.k;
  if (P.detail) [D.eyeW, D.eyeH] = [D.eyeW * 0.86, D.eyeH * 0.9];
  f.span('head', P.headW, HEAD_BOTTOM, HEAD_BOTTOM + P.headH, P.headD, L.skin[1], 0, 0, { r: P.headR, top: P.headR * 1.05, bot: P.headR * 0.85, s: P.soft && f.lean === 1 ? 4 : 3 });
  const skull = f.pieces[f.pieces.length - 1]!;
  if (P.detail && f.lowHat) skull.geo = withoutCrown(skull.geo, P.headH / 2 - 0.1);
  for (const sx of [-1, 1]) {
    const x = sx * F.eyeX;
    f.add('eyes', oval(D.eyeW, D.eyeH, P.detail && f.lean === 1 ? 18 : 10), 'ink', x, 0, 0.005);
    f.add('eyes', oval(0.028 * k, 0.03 * k, 6), 'white', x - 0.014 * k, 0.026 * k, 0.009);
    f.add('eyesJoy', curve(0.096 * k, -0.04 * k, 0.03 * k, 4), 'ink', x, 0, 0.007);
    const cx = sx * 0.3 * P.headW;
    const cy = F.eyeY - 0.1 * k;
    const turn = Math.atan2(headFrontZ(P, cx - 0.02, cy) - headFrontZ(P, cx + 0.02, cy), 0.04);
    if (!P.detail) f.add('head', oval(0.09 * k, 0.05 * k, 8), 'rose', cx, cy, headFrontZ(P, cx, cy) + (P.soft ? 0.013 : 0.006), { ry: turn });
  }
  // r3 brows: a tiny flat ink dash on the face surface just over each eye dot (never in the hair colour: on light hair a
  // pale brow vanished and on dark hair it read as a floating hook). Shown only on moods (character.ts faceUpdate).
  if (DOLL_BROWS === 'mood') {
    const browZ = headFrontZ(P, F.eyeX, F.browY) - P.headD / 2 + 0.006;
    for (const b of ['browL', 'browR'] as const) f.add(b, oval(D.browW, D.browT, 8), 'ink', 0, 0, browZ);
  }
  // the rugged doll: a calm, wider line
  f.add('mouth', P.detail ? curve(0.09 * k, 0.017, 0.011, 8) : curve(0.05 * k, 0.012, 0.016, 4), 'walnut', 0, 0, 0.006);
  f.add('mouthSmile', oval(0.075 * k, 0.07 * k, 8, Math.PI, Math.PI * 2), 'walnut', 0, 0.016 * k, 0.006);
  f.add('mouthSmile', flatPoly([[-0.02 * k, -0.007 * k], [0, -0.017 * k], [0.02 * k, -0.007 * k], [0, -0.001]]), 'rose', 0, 0, 0.009);
  f.add('mouthO', oval(0.044 * k, 0.05 * k, 8), 'walnut', 0, -0.003, 0.006);
  f.add('mouthSad', curve(0.05 * k, -0.02, 0.015, 4), 'walnut', 0, -0.004, 0.006);
}

export function buildHead(f: BlockyBuilder, L: Look): void {
  const P = f.P;
  if (P.doll) return buildDollFace(f, L);
  const S = L.skin;
  const F = faceLines(P);
  const k = P.headW / 0.58;
  f.span('head', P.headW, HEAD_BOTTOM, HEAD_BOTTOM + P.headH, P.headD, S[1], 0, 0, { r: P.headR, top: P.headR * 1.05, bot: P.headR * 0.82, s: 3 });
  for (const sx of [-1, 1]) f.ball('head', 0.05, S[1], sx * (P.headW / 2 + 0.004), F.eyeY - 0.03, -0.015, 0.7, 1.1, 0.9, 1);
  // A small button nose and two flat rosy cheeks, set wide and low.
  const noseY = F.eyeY - 0.06 * k;
  f.ball('head', 0.03 * k, S[2], 0, noseY, headFrontZ(P, 0, noseY) + 0.002, 1, 0.74, 0.62, 1);
  for (const sx of [-1, 1]) {
    const cx = sx * 0.178 * k;
    const cy = F.eyeY - 0.078 * k;
    const turn = Math.atan2(headFrontZ(P, cx - 0.02, cy) - headFrontZ(P, cx + 0.02, cy), 0.04);
    f.add('head', oval(0.074 * k, 0.04 * k, 8), 'rose', cx, cy, headFrontZ(P, cx, cy) + 0.007, { ry: turn });
  }
  // Eyes: tall ink beans with one glint on the lit side (blink = the eyes bone squashed flat).
  for (const sx of [-1, 1]) {
    const x = sx * F.eyeX;
    f.add('eyes', oval(0.068 * k, 0.1 * k, 10), 'ink', x, 0, 0.005);
    f.add('eyes', oval(0.03 * k, 0.032 * k, 6), 'white', x - 0.011 * k, 0.022 * k, 0.009);
    f.add('eyesJoy', curve(0.088 * k, -0.036 * k, 0.027 * k, 4), 'ink', x, 0, 0.007);
  }
  // Owner 3 Dec late: no brows (DOLL_BROWS 'none' covers the classic face too; ?brows=mood in a dev build for sheets).
  if (DOLL_BROWS === 'mood') {
    const browZ = headFrontZ(P, F.eyeX, F.browY) - P.headD / 2 + 0.006;
    for (const b of ['browL', 'browR'] as const) f.add(b, curve(0.082 * k, -0.012, 0.022 * k, 3), 'ink', 0, 0, browZ);
  }
  // Mouths (one shown at a time): a soft closed smile, a wide grin, a round "o", a small frown.
  f.add('mouth', curve(0.08 * k, 0.017, 0.02, 4), 'walnut', 0, 0, 0.006);
  f.add('mouthSmile', oval(0.11 * k, 0.1 * k, 8, Math.PI, Math.PI * 2), 'walnut', 0, 0.022 * k, 0.006);
  f.add('mouthSmile', flatPoly([[-0.03 * k, -0.01 * k], [0, -0.025 * k], [0.03 * k, -0.01 * k], [0, -0.001]]), 'rose', 0, 0, 0.009);
  f.add('mouthO', oval(0.062 * k, 0.072 * k, 8), 'walnut', 0, -0.004, 0.006);
  f.add('mouthSad', curve(0.074 * k, -0.027, 0.021, 4), 'walnut', 0, -0.006, 0.006);
}

/** Columns of a mitten. */
const mittenCols = (f: BlockyBuilder): number => (f.P.detail ? 9 : 8);
/** The two mittens (always skin): soft blocks with a thumb nub. */
export function buildHands(f: BlockyBuilder, L: Look): void {
  const h = f.P.hand;
  if (f.P.soft) {
    // DOLL D: a round mitten a little wider than the wrist, with a small thumb toward the front
    for (const [bone, side] of [['handL', 1], ['handR', -1]] as const) {
      const r = (y: number, k: number): Ring => ({ y: y * h, rx: k * h * 0.96, rz: k * h, z: 0.003, e: 0.8 });
      shell(f, bone, [r(0.26, 0.3), r(0.12, 0.46), r(-0.2, 0.52), r(-0.5, 0.42), r(-0.68, 0.22), r(-0.72, f.P.detail ? 0 : 0.02)], L.skin[1], { cols: mittenCols(f), turn: 0.5 });
      f.ball(bone, h * 0.2, L.skin[1], side * h * 0.3, -0.012, h * 0.42, 0.9, 1.2, 1, f.P.detail && f.lean === 1 ? 2 : 1);
    }
    return;
  }
  for (const [bone, side] of [['handL', 1], ['handR', -1]] as const) {
    f.box(bone, h * 0.9, h, h * 0.98, L.skin[1], 0, -0.03, 0.004, { r: h * 0.34, s: 1 });
    f.ball(bone, h * 0.2, L.skin[1], side * h * 0.34, -0.014, h * 0.42, 0.9, 1.25, 1, 1);
  }
}
