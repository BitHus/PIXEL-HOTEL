// L2c THE CARNIVAL GROUNDS, the ground and everything that stands still (owner L14). KERMIS 25 DEC (sheet Bladen/kermis.png; it was one stall in
// five colours on a disc in a starry sky): the big striped tent at the end of the main path is the eye-catcher (carnivalTents3d.ts), every stall has
// a shape of its own, two rides turn behind the fence (carnivalRides3d.ts) and the field lies in the land outside the town wall (carnivalLand3d.ts).
// Here: the stone arch with the gate (shut while the fair is closed, swung open while it is open), the hour sign, the fence, strings of
// bulbs and pennants over the paths, and the light: the town's own hour light (square/townNight3d.ts createHourGrade) with soft lamp pools in the dark.
// The near things are ONE baked mesh + ONE glow mesh, the land behind them one tiled mesh that melts into the sky. Budget: carnivalTris.test.ts
// (25k triangles, 30 draw calls). The layout is data (shared/data/carnival.json). No rules here: `open` and the sign words are handed in.
import * as THREE from 'three';
import { CARNIVAL, CARNIVAL_BOOTHS, townLeaf, TOWN_SEASON_TINTS, type PaletteName, type Room } from '@pixel-hotel/shared';
import { hex, reducedMotion } from '../kit.ts';
import { natureMaterial, painted } from '../nature/paint3d.ts';
import type { NatureLook } from '../nature/plants3d.ts';
import { bake, bakedGlow, bakedSolid, bakeHide, freeTemplate } from '../square/squareBake.ts';
import { asLight, createHourGrade, GLOW_DAY_SHARE, glowTexture, type Pool, poolGeometry, townHour } from '../square/townNight3d.ts';
import { setTownSeason } from '../square/townSeason3d.ts';
import { pillow } from '../square/snowCap3d.ts';
import { chunk, stick } from '../square/stallKit3d.ts';
import { boxFaces, shell, tint } from '../square/townPieces3d.ts';
import { woodsDress } from '../woods/woodsSeason.ts';
import type { World } from '../world.ts';
import { FADE, meltAway, meltUniforms, tiled } from '../yard/yard3d.ts';
import { beam, BLUE, bulbString, clothOf, CORAL, CREAM, fairFence, fairLantern, IRON, type P, pennants, post, Sheet, SNOW, STONE, STONE_LIGHT, turnedThing, type V3, WOOD, WOOD_LIGHT } from './carnivalKit3d.ts';
import { backField, groundGeometries, groundTexture, surroundings, tufts, YARD } from './carnivalLand3d.ts';
import { carouselFoot, CAROUSEL, createRides, WHEEL, wheelFoot } from './carnivalRides3d.ts';
import { BIG_TENT, bigTent, CLAW_GLASS, prizeTent, stall } from './carnivalTents3d.ts';

/** What the gate shows on this visit (set by carnival3d.ts before the room is shown; the world is rebuilt when it changes). */
export interface CarnivalLook {
  open: boolean;
  /** 'Open' or 'Opens at 18:00'. */
  sign: string;
}
let look: CarnivalLook = { open: false, sign: 'Closed' };
export function setCarnivalLook(next: CarnivalLook): void {
  look = { ...next };
}
export const carnivalLook = (): CarnivalLook => look;

/** A board with words: one small texture on one plane (the hotel sign's pattern). */
function wordBoard(text: string, w: number, h: number, back: PaletteName, ink: PaletteName): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.max(16, Math.round((256 * h) / w));
  const g = c.getContext('2d')!;
  g.fillStyle = hex('walnut');
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = hex(back);
  g.fillRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = 'rgba(255,240,200,0.18)';
  g.fillRect(4, 4, c.width - 8, 3);
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  let size = Math.round(c.height * 0.52);
  g.font = `bold ${size}px ${font}`;
  // Long words shrink to fit the board.
  const wide = g.measureText(text).width;
  if (wide > c.width - 24) {
    size = Math.max(10, Math.floor((size * (c.width - 24)) / wide));
    g.font = `bold ${size}px ${font}`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = hex('outline');
  g.fillText(text, c.width / 2 + 1, c.height / 2 + 3);
  g.fillStyle = hex(ink);
  g.fillText(text, c.width / 2, c.height / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  m.userData.ownTexture = true; // roomView frees it with the world
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

/** THE GATE (sheet kermis.png, first row; rebuilt 27 DEC: it was a flat blue box). Two fat blue pillars with worn edges on flared stone feet, a
 * stone collar and a rounded cap, a cream cloth with a coral hem from a wooden rod; between them a ring of loose cut stones under a blue
 * beam that bends up to its key block. The two leaves lie across the way when shut, along the path when open. Snow lies in soft pillows. */
function gate(t: P, x: number, z0: number, z1: number, open: boolean, snow: boolean): void {
  const mid = (z0 + z1) / 2;
  const BLUE_L = tint('navy', 'steel', 0.42);
  for (const s of [-1, 1]) {
    const z = s < 0 ? z0 - 0.42 : z1 + 0.42;
    painted(chunk(t, 0.9, 0.36, 0.86, STONE_LIGHT, x, 0, z, 0.07, 0.05), 'stone');
    painted(chunk(t, 0.82, 0.34, 0.78, STONE, x, 0.34, z, 0.07), 'stone');
    painted(chunk(t, 0.68, 1.98, 0.64, BLUE, x, 0.64, z, 0.04, 0.05), 'planks');
    // Corner boards: the pillar reads as built, not as one box.
    for (const [q, r] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) stick(t, 0.13, 1.96, 0.13, BLUE_L, x + q * 0.31, 0.64, z + r * 0.29);
    painted(chunk(t, 0.92, 0.24, 0.88, STONE_LIGHT, x, 2.58, z, 0.07), 'stone');
    chunk(t, 0.8, 0.42, 0.76, BLUE_L, x, 2.8, z, 0.17);
    if (snow) pillow(t, 0.72, 0.68, 0.2, x, 3.16, z, s + 3);
    for (const q of [-1, 1]) {
      const px = x + q * 0.4;
      // The cloth: a coral hem all round a cream field, a swallow tail; it bows a little off the wood.
      for (const [w, top, low, tail, out, tone] of [[0.215, 2.3, 1.16, 0.2, 0, CORAL], [0.135, 2.3, 1.3, 0.13, 0.014, CREAM]] as const) {
        const c = new Sheet();
        const px1 = px + q * (out + 0.05);
        const px0 = px + q * out;
        for (const r of [-1, 1]) {
          c.quad([px0, top, z], [px0, top, z + r * w], [px1, 1.75, z + r * w], [px1, 1.75, z], [q, 0.15, 0]);
          c.quad([px1, 1.75, z], [px1, 1.75, z + r * w], [px0, low - tail, z + r * w], [px0, low, z], [q, -0.15, 0]);
        }
        c.mesh(t, tone);
      }
      beam(t, [px + q * 0.03, 2.35, z - 0.27], [px + q * 0.03, 2.35, z + 0.27], 0.1, WOOD_LIGHT);
    }
  }
  // The arch: loose cut stones with a dark joint between them; the blue beam bends over them.
  const N = 9;
  const [cy, r0, r1] = [1.4, 0.94, 1.27];
  const [stoneA, stoneB, joint, over] = [new Sheet(), new Sheet(), new Sheet(), new Sheet()];
  const at = (a: number, r: number): [number, number] => [mid - Math.cos(a) * r, cy + Math.sin(a) * r];
  const lift = (z: number): number => 2.78 + 0.2 * (1 - ((z - mid) / 1.2) ** 2);
  for (let k = 0; k < N; k++) {
    const [a0, a1] = [(k / N) * Math.PI, ((k + 1) / N) * Math.PI];
    const am = (a0 + a1) / 2;
    const ring = k % 2 ? stoneA : stoneB;
    const [n0]: [V3] = [[0, -Math.sin(am), Math.cos(am)]];
    const big = k % 2 ? 0.03 : 0;
    for (const q of [-1, 1]) {
      const [px, pe] = [x + q * (0.37 + big), x + q * 0.31];
      const out = [at(a0, r0), at(a1, r0), at(a1, r1 + big), at(a0, r1 + big)];
      const g = 0.045;
      const face = [at(a0 + g, r0 + 0.05), at(a1 - g, r0 + 0.05), at(a1 - g, r1 + big - 0.05), at(a0 + g, r1 + big - 0.05)];
      const v = (c: readonly [number, number], w: number): V3 => [w, c[1], c[0]];
      ring.quad(v(face[0]!, px), v(face[1]!, px), v(face[2]!, px), v(face[3]!, px), [q, 0, 0]);
      // The worn edge of every stone catches the light its own way.
      for (let e = 0; e < 4; e++) {
        const f = (e + 1) % 4;
        const [mz, my] = [(out[e]![0] + out[f]![0]) / 2, (out[e]![1] + out[f]![1]) / 2];
        const [oz, oy] = at(am, (r0 + r1) / 2);
        const l = Math.hypot(mz - oz, my - oy) || 1;
        ring.quad(v(face[e]!, px), v(face[f]!, px), v(out[f]!, pe), v(out[e]!, pe), [q * 0.8, ((my - oy) / l) * 0.8, ((mz - oz) / l) * 0.8]);
      }
      const po = x + q * 0.27;
      over.quad(v(at(a0, r1 - 0.04), po), v(at(a1, r1 - 0.04), po), [po, lift(at(a1, r1)[0]), at(a1, r1)[0]], [po, lift(at(a0, r1)[0]), at(a0, r1)[0]], [q, 0, 0]);
    }
    const under = (c: Sheet, r: number, n: V3): void => { const [p0, p1] = [at(a0, r), at(a1, r)]; c.quad([x - 0.32, p0[1], p0[0]], [x - 0.32, p1[1], p1[0]], [x + 0.32, p1[1], p1[0]], [x + 0.32, p0[1], p0[0]], n); };
    under(k % 2 ? joint : ring, r0, n0);
  }
  stoneA.mesh(t, STONE_LIGHT);
  stoneB.mesh(t, STONE);
  joint.mesh(t, STONE);
  over.mesh(t, BLUE, 'planks');
  for (const z of [z0 - 0.05, z1 + 0.05]) {
    painted(chunk(t, 0.72, 0.72, 0.34, STONE, x, 0, z, 0.05, 0.03), 'stone');
    painted(chunk(t, 0.66, cy - 0.7, 0.3, STONE_LIGHT, x, 0.7, z, 0.05), 'stone');
  }
  // The bent top beam in four lengths, its key block.
  const bend = [-1.12, -0.58, 0, 0.58, 1.12].map((z): V3 => [x, lift(mid + z) + 0.06, mid + z]);
  for (let i = 0; i < 4; i++) beam(t, bend[i]!, bend[i + 1]!, 0.66, BLUE_L, 'planks', 0.2);
  painted(chunk(t, 0.8, 0.68, 0.46, BLUE_L, x, 2.6, mid, 0.1), 'planks');
  if (snow) {
    pillow(t, 0.72, 0.4, 0.14, x, 3.25, mid, 5, 6);
    for (const s of [-1, 1]) pillow(t, 0.62, 0.78, 0.13, x, 3.0, mid + s * 0.64, s + 8, 6);
  }
  const half = (z1 - z0) / 2 - 0.12;
  for (const s of [0, 1]) {
    const leaf = new THREE.Group();
    // Built along +z from the hinge: five fat boards, the middle one highest, two rails.
    for (let i = 0; i < 5; i++) painted(shell(leaf, 0.08, 1.0 + 0.14 * (2 - Math.abs(i - 2)), half / 5 - 0.02, i % 2 ? CREAM : CORAL, 0, 0.06, (i + 0.5) * (half / 5)), 'planks');
    for (const y of [0.28, 0.86]) painted(boxFaces(leaf, 0.16, 0.11, half, WOOD, 0, y, half / 2, [0, 1, 2, 3, 4, 5]), 'planks');
    leaf.position.set(x, 0, s === 0 ? z0 + 0.12 : z1 - 0.12);
    // Shut: the leaves meet in the middle. Open: each lies along the path, into the fair.
    leaf.rotation.y = open ? Math.PI / 2 : s === 0 ? 0 : Math.PI;
    t.add(leaf);
  }
}

/** Every lamp's soft light on the ground after dark (square/townNight3d.ts: capped, never white). */
function lampPools(lanterns: readonly (readonly [number, number])[], snow: boolean): Pool[] {
  // Snow throws nearly all light back: less of it, and warmer, so blue moonlit snow turns a soft warm white.
  const warm = snow ? ([1, 0.55, 0.2] as const) : ([1, 0.8, 0.56] as const);
  const out: Pool[] = lanterns.map(([x, z]) => ({ kind: 'lamp', x, z, w: 4.6, d: 4.6, rgb: warm, k: 0.7 }));
  for (const b of CARNIVAL_BOOTHS) out.push({ kind: 'stall', x: b.col + 1.5, z: b.row + 2.4, w: 4.6, d: 3.2, rgb: warm, k: 0.75 });
  out.push({ kind: 'stall', x: CARNIVAL.prizeBooth.col + 2, z: CARNIVAL.prizeBooth.row + 2.4, w: 5.6, d: 3.2, rgb: warm, k: 0.75 });
  // The main path under the bulbs, the round, the tent's mouth.
  for (const x of [7.6, 12.5, 17.4]) out.push({ kind: 'lamp', x, z: 6.8, w: 6.2, d: 5, rgb: warm, k: 0.55 });
  out.push({ kind: 'door', x: BIG_TENT.x - 3.4, z: BIG_TENT.z, w: 5, d: 4.4, rgb: [1, 0.72, 0.5], k: 0.85 });
  out.push({ kind: 'lamp', x: CAROUSEL.x, z: CAROUSEL.z, w: 7.4, d: 7.4, rgb: warm, k: 0.7 }, { kind: 'lamp', x: WHEEL.x, z: WHEEL.z + 0.6, w: 6.4, d: 4.4, rgb: warm, k: 0.55 });
  for (const c of YARD) if (c.kind === 'cart' || c.kind === 'hut' || c.kind === 'pretzels') out.push({ kind: 'window', x: c.x, z: c.z + (c.z < 0 ? 1.2 : -1.2), w: 3, d: 2.4, rgb: warm, k: 0.6 });
  if (snow) return out.map((q) => (q.kind === 'lamp' && q.w < 5 ? { ...q, w: 3.4, d: 3.4, k: q.k * 0.25 } : { ...q, k: q.k * 0.65 }));
  return out;
}

const landMat = meltAway(natureMaterial(), 'fair-land', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, yardFar);');

export function buildCarnivalWorld(_room: Room): World {
  const group = new THREE.Group();
  const [w, h] = [CARNIVAL.w, CARNIVAL.h];
  const dress = woodsDress();
  const snow = dress.snow;
  setTownSeason(dress.season);
  const leaf = (n: PaletteName): PaletteName => townLeaf(dress.season, n);
  const nature: NatureLook = { snow, leaf, ...(dress.season === 'summer' ? {} : { blooms: TOWN_SEASON_TINTS[dress.season].blooms }) };
  const owned: { dispose(): void }[] = [];

  // THE GROUND: the walked field (the floor the taps hit) and the ground round it, one painted texture.
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(snow), roughness: 0.95 });
  groundMat.userData.ownTexture = true; // roomView frees it with the world
  const geo = groundGeometries();
  const ground = new THREE.Mesh(geo.field, groundMat);
  const round = new THREE.Mesh(geo.round, groundMat);
  for (const m of [ground, round]) {
    m.receiveShadow = true;
    group.add(m);
  }

  // THE FAIR.
  const t = new THREE.Group();
  const gx = CARNIVAL.gate.col + 0.5;
  const gz0 = CARNIVAL.gate.row;
  const gz1 = CARNIVAL.gate.row + 2;
  gate(t, gx, gz0, gz1, look.open, snow);
  bigTent(t, snow);
  for (const b of CARNIVAL_BOOTHS) stall(t, b, snow);
  const pz = CARNIVAL.prizeBooth;
  const prizes = new THREE.Group();
  prizes.position.set(pz.col, 0, pz.row);
  t.add(prizes);
  prizeTent(prizes, clothOf(pz.tent[0]), CREAM, snow);
  wheelFoot(t);
  carouselFoot(t);
  backField(t, snow);
  tufts(t, nature);
  // The fence: through the field on both sides of the gate (it blocks, data), and round the field, open to the tent.
  fairFence(t, gx, -0.25, gx, gz0 - 0.85, snow);
  fairFence(t, gx, gz1 + 0.85, gx, h + 0.25, snow);
  fairFence(t, gx, -0.25, w + 0.25, -0.25, snow);
  fairFence(t, gx, h + 0.25, w + 0.25, h + 0.25, snow);
  fairFence(t, w + 0.25, -0.25, w + 0.25, BIG_TENT.z - 1.9, snow);
  fairFence(t, w + 0.25, BIG_TENT.z + 1.9, w + 0.25, h + 0.25, snow);
  // A rope across the tent's mouth: the big show is not on.
  for (const s of [-1, 1]) turnedThing(t, [[0.2, 0], [0.2, 0.07], [0.06, 0.12], [0.06, 0.74], [0.12, 0.8], [0.001, 0.92]], w + 0.25, 0, BIG_TENT.z + s * 0.95, IRON, 8);
  const rope: V3[] = [0, 0.25, 0.5, 0.75, 1].map((k) => [w + 0.25, 0.7 - Math.sin(k * Math.PI) * 0.2, BIG_TENT.z - 0.95 + 1.9 * k]);
  for (let i = 0; i + 1 < rope.length; i++) beam(t, rope[i]!, rope[i + 1]!, 0.075, CORAL, 'none');

  // The hour sign: a board on a post beside the gate (its words are the texture plane below).
  const sx = CARNIVAL.sign.col + 0.5;
  const sz = CARNIVAL.sign.row + 0.5;
  post(t, sx, sz, 1.86, 0.16);
  painted(boxFaces(t, 1.56, 0.7, 0.1, WOOD, sx, 1.08, sz + 0.1, [0, 1, 2, 3, 4, 5]), 'planks');

  // Lanterns: at the fence, never on a walked cell.
  const lanterns = [[gx, -0.85], [gx, h + 0.85], [w + 0.95, 4.2], [w + 0.95, 9.9], [-0.7, 5.1], [-0.7, 8.9], [16.4, h + 0.95], [9.9, -0.95], [16.1, -0.95]] as const;
  for (const [x, z] of lanterns) fairLantern(t, x, z, snow);

  // Bulbs over the main path from roof to roof, and to two tall masts by the tent; pennants round the edge.
  const high = 2.62;
  const N = { darts: [8.5, 2.9], mug: [12.5, 2.6], bowl: [16.5, 2.5] } as const;
  const S = { claw: [9.1, 8.3], prizeL: [15.0, 8.9], prizeR: [17.0, 8.9] } as const;
  const masts: readonly (readonly [number, number])[] = [[w + 0.25, 4.7], [w + 0.25, 9.3]];
  for (const [x, z] of masts) {
    post(t, x, z, 3.1, 0.2);
    turnedThing(t, [[0.05, 0], [0.13, 0.07], [0.13, 0.17], [0.001, 0.26]], x, 3.16, z, WOOD_LIGHT, 7);
  }
  const lines: readonly (readonly [V3, V3])[] = [
    [[gx, 2.9, gz0 - 0.4], [N.darts[0], 2.9, N.darts[1] - 0.8]],
    [[gx, 2.9, gz1 + 0.4], [S.claw[0], high + 0.1, S.claw[1] + 0.5]],
    [[N.darts[0], 2.95, N.darts[1] - 0.8], [S.claw[0], high + 0.1, S.claw[1] + 0.5]],
    [[N.mug[0], high + 0.1, N.mug[1] - 0.6], [S.prizeL[0], 3.0, S.prizeL[1]]],
    [[S.prizeL[0], 3.0, S.prizeL[1]], [N.bowl[0], high, N.bowl[1] - 0.8]],
    [[N.bowl[0] + 1.3, high, N.bowl[1] - 0.9], [S.prizeR[0], 3.0, S.prizeR[1]]],
    [[S.prizeR[0], 3.0, S.prizeR[1]], [masts[1]![0], 3.15, masts[1]![1]]],
  ];
  lines.forEach(([a, b], i) => bulbString(t, a, b, 0.42, i));
  const flags: readonly (readonly [V3, V3])[] = [
    [[8.5, 2.95, 2.0], [11.05, 1.98, 1.95]], [[14.05, 1.98, 1.95], [15.1, 2.6, 1.6]], [[17.9, 2.6, 1.6], [20.5, 3.0, 1.0]], [[20.5, 3.0, 1.0], [masts[0]![0], 3.1, masts[0]![1]]],
    [[9.78, 2.46, 9.5], [14.1, 1.9, 9.7]], [[17.9, 1.9, 9.7], [masts[1]![0], 3.0, masts[1]![1]]],
  ];
  flags.forEach(([a, b], i) => pennants(t, a, b, 0.28, i));

  const near = bake(bakeHide(t, 'down'));
  freeTemplate(t);
  const solid = new THREE.Mesh(near.solid!, bakedSolid);
  solid.name = 'carnival-solid';
  solid.castShadow = solid.receiveShadow = true;
  group.add(solid);
  group.add(Object.assign(new THREE.Mesh(near.glow!, bakedGlow), { name: 'carnival-glow' }));
  const rides = createRides(snow);
  group.add(rides.group);

  // THE LAND round it: one baked mesh in tiles, out of view costs nothing.
  const far = new THREE.Group();
  surroundings(far, snow, nature);
  const land = bake(bakeHide(far, 'down'));
  freeTemplate(far);
  const landMesh = tiled(land.solid!, landMat, 10);
  landMesh.name = 'carnival-land';
  landMesh.position.y = -0.012;
  landMesh.receiveShadow = true;
  landMesh.onBeforeRender = function (this: THREE.BatchedMesh, r, scene, ...rest) {
    THREE.BatchedMesh.prototype.onBeforeRender.call(this, r, scene, ...rest);
    if (scene.background instanceof THREE.Color) meltUniforms.uSky.value.copy(scene.background);
    meltUniforms.uMid.value.set(w / 2, h / 2);
    meltUniforms.uFade.value.set(...FADE);
  };
  group.add(landMesh);
  if (land.glow) group.add(new THREE.Mesh(land.glow, bakedGlow));
  land.solid!.dispose();

  // The claw's glass.
  const claw = CARNIVAL_BOOTHS.find((b) => b.game === 'claw' && b.open);
  if (claw) {
    const g = CLAW_GLASS;
    const pane = new THREE.BoxGeometry(g.w - 0.06, g.y1 - g.y0, g.d - 0.06).translate(claw.col + g.x, (g.y0 + g.y1) / 2, claw.row + g.z);
    const glassMat = new THREE.MeshStandardMaterial({ color: '#d8ecf4', transparent: true, opacity: 0.16, roughness: 0.2, depthWrite: false });
    owned.push(pane, glassMat);
    group.add(new THREE.Mesh(pane, glassMat));
  }

  // LIGHT: the town's hour, its lamps' pools after dark.
  const poolMap = glowTexture();
  const poolMat = asLight(new THREE.MeshBasicMaterial({ map: poolMap, vertexColors: true, transparent: true, depthWrite: false, fog: false }));
  const poolGeo = poolGeometry(lampPools(lanterns, snow));
  const pools = new THREE.Mesh(poolGeo, poolMat);
  pools.renderOrder = 4;
  group.add(pools);
  owned.push(poolMap, poolMat, poolGeo);

  const hours = wordBoard(look.sign, 1.4, 0.52, look.open ? 'forest' : 'night', 'cream');
  hours.position.set(sx, 1.43, sz + 0.156);
  group.add(hours);

  const grade = createHourGrade(group, townHour, snow);
  group.addEventListener('removed', () => {
    grade.restore();
    bakedGlow.color.setScalar(1);
    for (const o of owned) o.dispose();
  });
  let last = -1;
  return {
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    openAir: true,
    cutaway() {},
    animate(now) {
      const dt = last < 0 ? 0 : Math.min(0.25, Math.max(0, now - last));
      last = now;
      grade.update(dt);
      const dark = grade.dark;
      bakedGlow.color.setScalar(GLOW_DAY_SHARE + (1 - GLOW_DAY_SHARE) * dark);
      poolMat.opacity = Math.min(1, dark);
      pools.visible = dark > 0.02;
      if (!reducedMotion()) rides.turn(now);
    },
  };
}
