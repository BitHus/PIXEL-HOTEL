// 3D LAKESIDE ground (room kind 'lakeside'): the terrain from the shared pond grid (lakeLayout terrainAt over LAKE_LEVELS: grass,
// sand, shallow, deep), the water (WT1: the shared look, fx/waterLook3d.ts, a grid that knows its depth), the pier (LAKE_PIER), bushes (LAKE_BUSHES), the pond decor (LAKE_POND_DECOR: reeds,
// rocks, rowboat, lantern), lily pads on open water, fireflies at night and the island. The trees (chop, fall, stump, regrow) and
// the bobber belong to the place (game/lakePlay3d.ts) because they change. Instanced where it repeats. No rules here.
import * as THREE from 'three';
import { doorX, doorY, isPierCell, isWaterCell, LAKE_BUSHES, LAKE_COLS, LAKE_PIER, LAKE_POND_DECOR, LAKE_ROWS, terrainAt, type Room } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, matLook, reducedMotion, U } from '../kit.ts';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import type { World } from '../world.ts';
import { Fireflies, Flyers, forest, hash2, instanced, islandAround, placeAt, ringSpots, tuftMesh } from './outdoorKit.ts';
import { parkOn } from '../square/parkFlag.ts';
import { mergeInto, mergeStatic, paletteFinish } from '../room/mergeStatic.ts';
import { createHourGrade, townHour } from '../square/townNight3d.ts';
import { cutForCatch } from './lakeSee3d.ts';
import { buildParkDress } from './parkDress3d.ts';
import { parkPlan } from './parkPlan.ts';
import { buildParkWinter, iceShelf, PARK_PINE, parkWinter, SNOW_TRODDEN, snowCover, snowGround } from './parkWinter3d.ts';
import { createSnowfall3d } from '../realm/snowfall3d.ts';
import { readEffects } from '../core/particles3d.ts';

/** The water surface height (units); the pond floor dips below it. */
export const WATER_Y = -0.14;

/** Ground height for a terrain level (0 grass .. 3 deep): flat land, a soft shore, a dipping pond floor. */
export function groundY(level: number): number {
  if (level <= 1) return -0.03 * level;
  return -0.03 - (level - 1) * 0.34;
}

const GRASS = new THREE.Color(hex('green'));
const SAND = new THREE.Color(hex('sand'));
const WET = new THREE.Color('#8a7356');
const DEEP = new THREE.Color(hex('navy'));

/** WT1: the shore foam: blocks of "distance" per unit of water depth (the bank slope), and the depth that reads fully deep. */
export const LAKE_SHORE_K = 3.2;
export const LAKE_DEEP = 0.55;
/** WT1: sub-quads per cell side of the water grid. */
const LAKE_WATER_SEG = 2;

/** The water's depth at (x, z) (units): the surface minus the ground there, the ground sampled like the terrain mesh. */
export function lakeDepthAt(x: number, z: number): number {
  return WATER_Y - groundY(terrainAt({ x: Math.min(LAKE_COLS * U - 0.01, Math.max(0, x) * U), y: Math.min(LAKE_ROWS * U - 0.01, Math.max(0, z) * U) }));
}

/** WT1: the pond's water surface: LAKE_WATER_SEG x LAKE_WATER_SEG quads per water cell and per cell next to one (the bank slope), each
 *  corner with its depth (aDepth); quads that lie fully under the land are left out. Pure (no material). */
export function lakeWaterGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const depth: number[] = [];
  const idx: number[] = [];
  const near = (c: number, r: number): boolean => {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (isWaterCell(c + dc, r + dr)) return true;
    return false;
  };
  const s = 1 / LAKE_WATER_SEG;
  for (let r = 0; r < LAKE_ROWS; r++)
    for (let c = 0; c < LAKE_COLS; c++) {
      if (!near(c, r)) continue;
      for (let j = 0; j < LAKE_WATER_SEG; j++)
        for (let i = 0; i < LAKE_WATER_SEG; i++) {
          const x = c + i * s;
          const z = r + j * s;
          const corners = [[x, z], [x, z + s], [x + s, z + s], [x + s, z]] as const;
          const d = corners.map(([cx, cz]) => lakeDepthAt(cx, cz));
          if (Math.max(...d) < -0.02) continue;
          const b = pos.length / 3;
          corners.forEach(([cx, cz], k) => {
            pos.push(cx, WATER_Y, cz);
            depth.push(d[k]!);
          });
          idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/** `grass` = the land's own colour here (summer grass, or snow at Midwinter: then the shore sand shows as a thin frosted rim). */
function terrainColour(level: number, out: THREE.Color, grass: THREE.Color = GRASS, sand: THREE.Color = SAND): THREE.Color {
  if (level < 0.55) return out.copy(grass);
  if (level < 1.2) return out.copy(grass).lerp(sand, Math.min(1, (level - 0.55) / 0.4));
  if (level < 2.2) return out.copy(sand).lerp(WET, (level - 1.2) / 1);
  return out.copy(WET).lerp(DEEP, Math.min(1, (level - 2.2) / 0.8));
}

/** `winter` = the Midwinter look (parkWinter3d.ts); the park only, the plain lakeside stays as it is. */
export function buildLakeWorld(room: Room, winter = parkOn() && parkWinter()): World {
  const group = new THREE.Group();
  const w = room.w / U;
  const h = room.h / U;

  // Terrain: a height field, 4 quads per cell, vertex colours.
  const seg = 4;
  const geo = new THREE.PlaneGeometry(w, h, Math.round(w * seg), Math.round(h * seg)).rotateX(-Math.PI / 2);
  geo.translate(w / 2, 0, h / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colours = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const land = new THREE.Color();
  const frost = new THREE.Color(hex('silver')).lerp(SAND, 0.3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const level = terrainAt({ x: Math.min(LAKE_COLS * U - 0.01, x * U), y: Math.min(LAKE_ROWS * U - 0.01, z * U) });
    pos.setY(i, groundY(level));
    terrainColour(level, c, winter ? snowGround(x, z, w, h, land) : GRASS, winter ? frost : SAND);
    const n = winter ? 0.98 + hash2(Math.round(x * 4), Math.round(z * 4), 7) * 0.03 : 0.94 + hash2(Math.round(x * 4), Math.round(z * 4), 7) * 0.1;
    colours.set([c.r * n, c.g * n, c.b * n], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true;
  group.add(ground);

  // Water: one see-through plane over the pond's box, a slow shimmer.
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  const lilies: THREE.Matrix4[] = [];
  const lilyTones: string[] = [];
  for (let r = 0; r < LAKE_ROWS; r++) {
    for (let col = 0; col < LAKE_COLS; col++) {
      if (!isWaterCell(col, r)) continue;
      x0 = Math.min(x0, col);
      x1 = Math.max(x1, col + 1);
      z0 = Math.min(z0, r);
      z1 = Math.max(z1, r + 1);
      if (!isPierCell(col, r) && hash2(col, r, 13) < 0.22) {
        lilies.push(placeAt(col + 0.25 + hash2(col, r, 14) * 0.5, WATER_Y + 0.012, r + 0.25 + hash2(col, r, 15) * 0.5, 0.16 + hash2(col, r, 16) * 0.08, 1, 0.16 + hash2(col, r, 16) * 0.08, hash2(col, r, 17) * 6));
        lilyTones.push(hash2(col, r, 18) > 0.7 ? hex('lime') : hex('green'));
      }
    }
  }
  // WT1: the game's ONE water look (fx/waterLook3d.ts). The surface is a grid of small quads over every water cell and the ring round it,
  // each corner carrying the water's depth there (surface minus ground), so the shader finds the shore where the bank rises out of it
  // (a soft foam line), shallow teal over the sand and deep blue over the pond floor. One draw call, as before.
  const look = createWaterLook(
    { key: 'lake', vDecl: 'attribute float aDepth;\nvarying float vDepth;', vBody: 'vDepth = aDepth;', fDecl: 'varying float vDepth;', fBody: 'wShore = max(vDepth, 0.0) * LAKE_SHORE_K;\n    wDeep = clamp(vDepth / LAKE_DEEP, 0.0, 1.0);'.replace('LAKE_SHORE_K', LAKE_SHORE_K.toFixed(2)).replace('LAKE_DEEP', LAKE_DEEP.toFixed(2)) },
    { tone: 'clear' },
  );
  const waterGeo = lakeWaterGeometry();
  const water = tagWater(new THREE.Mesh(waterGeo, look.material));
  water.name = 'lake-water';
  water.renderOrder = 1;
  water.receiveShadow = true;
  group.add(water);
  const ice = winter ? iceShelf(waterGeo) : null;
  if (ice) group.add(ice);
  else if (lilies.length > 0) {
    const pad = new THREE.CylinderGeometry(1, 1, 0.02, 9, 1, false, 0.4, Math.PI * 2 - 0.6);
    group.add(instanced(pad, new THREE.MeshStandardMaterial({ roughness: 0.8 }), lilies, lilyTones, false));
  }

  // The pier: planks across, posts into the water, a step at the shore.
  const px = LAKE_PIER.x / U;
  const pz = LAKE_PIER.y / U;
  const pw = LAKE_PIER.w / U;
  const pd = LAKE_PIER.h / U;
  const planks: THREE.Matrix4[] = [];
  const tones: string[] = [];
  for (let i = 0; i < pw * 3; i++) {
    planks.push(placeAt(px + (i + 0.5) / 3, 0.06, pz + pd / 2, 1, 1, 1, 0));
    tones.push(i % 3 === 1 ? '#a0603e' : hex('oak'));
  }
  const deck = instanced(new THREE.BoxGeometry(0.31, 0.07, pd + 0.1), new THREE.MeshStandardMaterial({ roughness: 0.85 }), planks, tones);
  group.add(deck);
  const posts: THREE.Matrix4[] = [];
  for (let i = 0; i <= pw; i += 1.25) for (const dz of [0.04, pd - 0.04]) posts.push(placeAt(px + Math.min(pw - 0.05, i + 0.05), -0.3, pz + dz, 1));
  group.add(instanced(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 6), mat('walnut'), posts));

  // Bushes: three blobs each, one instanced mesh.
  const bushes: THREE.Matrix4[] = [];
  const bushTones: string[] = [];
  LAKE_BUSHES.forEach((b, i) => {
    const x = b.x / U;
    const z = b.y / U - 0.15;
    for (const [dx, dy, dz, r] of [[0, 0.22, 0, 0.34], [0.24, 0.16, 0.08, 0.24], [-0.22, 0.17, 0.06, 0.25]] as const) {
      bushes.push(placeAt(x + dx, dy, z + dz, r, r * 0.85, r));
      bushTones.push(hash2(i, Math.round(dx * 10), 3) > 0.5 ? hex('forest') : hex('green'));
    }
    if (i % 3 === 0) {
      bushes.push(placeAt(x + 0.1, 0.42, z + 0.2, 0.05));
      bushTones.push(hex('red'));
    }
  });
  group.add(instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.85 }), bushes, bushTones));

  // Pond decor.
  const reeds: THREE.Matrix4[] = [];
  let lantern: THREE.PointLight | null = null;
  for (const d of LAKE_POND_DECOR) {
    const x = d.x / U;
    const z = d.y / U;
    if (d.kind === 'reeds') {
      for (let i = 0; i < 7; i++) reeds.push(placeAt(x + (hash2(i, 1, d.x) - 0.5) * 0.5, -0.05, z - 0.2 + (hash2(i, 2, d.x) - 0.5) * 0.3, 1, 0.7 + hash2(i, 3, d.x) * 0.6, 1, 0, (hash2(i, 4, d.x) - 0.5) * 0.3));
    } else if (d.kind === 'rocks') {
      ball(group, 0.22, 'steel', x, 0.04, z - 0.2, 0).scale.y = 0.6;
      ball(group, 0.14, 'slate', x + 0.22, 0.02, z - 0.1, 0).scale.y = 0.7;
    } else if (d.kind === 'rowboat') {
      const boat = new THREE.Group();
      boat.position.set(x, WATER_Y, z - 0.4);
      boat.rotation.y = 0.5;
      box(boat, 1.5, 0.22, 0.6, 'walnut', 0, -0.06, 0, 0.12);
      box(boat, 1.3, 0.05, 0.44, 'oak', 0, 0.1, 0, 0.02);
      box(boat, 0.1, 0.05, 0.5, 'walnut', 0, 0.16, 0, 0.01);
      cyl(boat, 0.025, 0.025, 1.0, 'oak', 0.3, 0.14, 0.2, 5).rotation.z = 1.2;
      group.add(boat);
      boat.userData.bob = true;
    } else {
      cyl(group, 0.05, 0.06, 1.5, 'walnut', x, 0, z - 0.05, 6);
      box(group, 0.2, 0.24, 0.2, matLook('gold', { glow: 1.6 }), x, 1.3, z - 0.05, 0.03);
      box(group, 0.26, 0.05, 0.26, 'ink', x, 1.54, z - 0.05, 0.01);
      lantern = new THREE.PointLight(hex('orange'), 0, 5, 1.6);
      lantern.position.set(x, 1.4, z + 0.1);
      group.add(lantern);
    }
  }
  if (reeds.length > 0) {
    const reed = new THREE.CylinderGeometry(0.012, 0.02, 0.7, 4);
    reed.translate(0, 0.35, 0);
    group.add(instanced(reed, mat('forest'), reeds));
    group.add(instanced(new THREE.CapsuleGeometry(0.03, 0.08, 2, 5), mat('walnut'), reeds.map((m) => m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.7, 0)))));
  }

  // The island, scenery trees, a path from the door.
  const doorCx = doorX(room) / U;
  const doorZ = doorY(room) / U;
  const radius = islandAround(group, w, h, 0);
  // L2e TOWN PARK: the park keeps its hedges, benches and lamps free of the ring's trees (a wider clear strip round the room).
  const park = parkOn() ? buildParkDress(group, room.w, room.h, doorX(room), winter) : null;
  const clear = park ? 1.1 : 0;
  const outside = ringSpots(w, h, radius, 70, 53, (x, z) => !(Math.abs(x - doorCx) < 1.3 && z > doorZ) && !(clear > 0 && x > -clear && x < w + clear && z > -clear && z < h + clear) && !(winter && Math.hypot(x - PARK_PINE.x, z - PARK_PINE.z) < 2.4));
  group.add(forest(outside.filter((s) => s.k > 0.7).map((s) => ({ x: s.x, z: s.z, s: 0.7 + s.k * 0.5 })), 9));
  group.add(tuftMesh(outside.filter((s) => s.k <= 0.7)));
  // Tufts on the land inside (not on sand or water).
  const inner: { x: number; z: number; k: number }[] = [];
  for (let r = 0; r < h; r++) {
    for (let col = 0; col < w; col++) {
      const k = hash2(col, r, 61);
      if (k > 0.3) continue;
      const x = col + 0.2 + hash2(col, r, 62) * 0.6;
      const z = r + 0.2 + hash2(col, r, 63) * 0.6;
      if (terrainAt({ x: x * U, y: z * U }) < 0.4) inner.push({ x, z, k });
    }
  }
  group.add(tuftMesh(inner));

  const dragonflies = new Flyers([{ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, { x: x0 + 2, z: z1 - 1 }], [hex('sky'), hex('cyan')], 2.4, 0.55, 'dragonfly');
  const fireflies = new Fireflies({ x0: 0, z0: 0, x1: w, z1: h }, 18, 8);
  group.add(dragonflies.group, fireflies.group);
  let isNight = true;
  const boat = group.children.find((o) => o.userData.bob === true);
  // TOWN 10 DEC (FI-5): the same picture in fewer draw calls: the rowboat's planks are one mesh, and the plain-coloured loose pieces
  // (rocks, lantern post and cap, the island ring, side and underside) share one vertex-colour mesh per shadow flag.
  if (boat) mergeStatic(boat, { palette: true });
  const loose = group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o !== ground && o !== water && paletteFinish(o.material as THREE.Material) !== null);
  mergeInto(loose, group, { palette: true });
  for (const o of loose) o.removeFromParent();
  // MIDWINTER: snow on every top (after the merge, before the catch window: that copies the snowy materials), then the feast's own pieces.
  const feast = winter ? buildParkWinter(group, parkPlan(w, h, doorCx)) : null;
  if (winter) {
    const trodden = new Set<THREE.Object3D>([deck, ...(boat ? [boat] : [])]);
    snowCover(group, undefined, new Set<THREE.Object3D>([ground, water, ...(ice ? [ice] : []), ...trodden, ...(feast ? [feast.group] : []), ...(park ? park.bare : [])]));
    for (const o of trodden) snowCover(o, SNOW_TRODDEN);
  }
  const flakes = winter ? createSnowfall3d(group) : null;
  flakes?.setOn(readEffects() === 'full' && !reducedMotion());
  const middle = { x: w / 2, y: 0, z: h / 2 };
  let snowT = -1;
  // F3: what stands in front of a cast opens a window (lakeSee3d.ts); the ground, the water, the deck and the boat stay whole.
  cutForCatch(group, new Set<THREE.Object3D>([ground, water, ...(ice ? [ice] : []), deck, ...(boat ? [boat] : [])]), new Set(park ? [park.glass] : []));

  // TOWN 10 DEC: the TOWN PARK follows the same clock as the castle square (square/townNight3d.ts createHourGrade): walking the west
  // road from a sunny square no longer lands in the evening. Lamps, pools, fireflies and the water ease with the dark; leaving the park
  // gives the stage its own light back. No clock (sky clock off and no ?hour) = the stage's night toggle as before.
  const grade = park && townHour() !== null ? createHourGrade(group, townHour) : null;
  if (grade) group.addEventListener('removed', () => grade.restore());
  let lastT = -1;
  let gradeNight: boolean | null = null;
  const applyNight = (n: boolean): void => {
    isNight = n;
    // No fireflies or dragonflies over the snow.
    fireflies.group.visible = n && !winter;
    dragonflies.group.visible = !n && !winter;
    if (lantern) lantern.intensity = n ? 4 : 0;
  };

  return {
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway() {},
    animate(t) {
      if (grade && park) {
        grade.update(lastT < 0 ? 0 : Math.min(0.25, Math.max(0, t - lastT)));
        lastT = t;
        const dark = grade.dark;
        look.setNight(dark);
        park.dusk(dark);
        if (lantern) lantern.intensity = 4 * dark;
        const n = dark > 0.5;
        if (n !== gradeNight) {
          gradeNight = n;
          applyNight(n);
          if (lantern) lantern.intensity = 4 * dark;
        }
      }
      feast?.update(t, reducedMotion());
      flakes?.update(snowT < 0 ? 0 : t - snowT, t, middle);
      snowT = t;
      look.setCalm(reducedMotion());
      look.update(t);
      if (boat) {
        boat.position.y = WATER_Y + Math.sin(t * 1.2) * 0.02;
        boat.rotation.z = Math.sin(t * 0.9) * 0.03;
      }
      if (isNight) fireflies.update(t);
      else dragonflies.update(t);
    },
    night(n) {
      // With the hour grade the clock leads (animate); the stage toggle only feeds the grade.
      if (grade) return;
      applyNight(n);
      look.setNight(n);
      park?.night(n);
    },
  };
}
