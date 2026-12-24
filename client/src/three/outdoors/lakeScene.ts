// THE POND GARDEN of the town park (the saved lakeside room's 18 x 12 cells, at the park's own cell 0, 0): the water (WT1: the shared look,
// fx/waterLook3d.ts, a grid that knows its depth), the pier (LAKE_PIER), bushes (LAKE_BUSHES), the pond decor (LAKE_POND_DECOR: reeds, rocks,
// rowboat, lantern), lily pads, the park's dressing (parkDress3d.ts) and its winter (parkWinter3d.ts). The ground under it, the forest round it,
// the hour of the day and the falling snow are the whole park's (woods/woodsScene.ts, 24 Dec 2026: pond and wood are one place). The trees
// (chop, fall, stump, regrow) and the bobber belong to the place (game/lakePlay3d.ts) because they change. No rules here.
import * as THREE from 'three';
import { leafTexture } from '../nature/foliage.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { woodGeometry } from './woodlandKit.ts';
import { isPierCell, isWaterCell, LAKE_BUSHES, LAKE_COLS, LAKE_PIER, LAKE_POND_DECOR, LAKE_ROWS, terrainAt } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, matLook, reducedMotion, U } from '../kit.ts';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import { hash2, instanced, placeAt } from './outdoorKit.ts';
import { mergeInto, mergeStatic, paletteFinish } from '../room/mergeStatic.ts';
import { cutForCatch, setPosts } from './lakeSee3d.ts';
import { buildParkDress } from './parkDress3d.ts';
import { parkPlan } from './parkPlan.ts';
import { buildParkWinter, iceShelf, SNOW_TRODDEN, snowCover } from './parkWinter3d.ts';

/** The water surface height (units); the pond floor dips below it. */
export const WATER_Y = -0.14;

/** Ground height for a terrain level (0 grass .. 3 deep): flat land, a soft shore, a dipping pond floor. */
export function groundY(level: number): number {
  if (level <= 1) return -0.03 * level;
  return -0.03 - (level - 1) * 0.34;
}

/** The terrain level at which the pond's floor goes under the water. */
export const POND_WATERLINE = 1 + (-WATER_Y - 0.03) / 0.34;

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

export interface PondGarden {
  group: THREE.Group;
  /** Each frame; `dark` = the hour (0 day .. 1 night) of the park's one clock. */
  update(t: number, dark: number): void;
}

/** The copies of these instanced meshes as one vertex-colour mesh. */
function baked(from: readonly THREE.InstancedMesh[]): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (const o of from) {
    const tone = (o.material as THREE.MeshStandardMaterial).color;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(m);
      const own = g.getAttribute('color') as THREE.BufferAttribute | undefined;
      const n = g.getAttribute('position').count;
      const col = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        c.copy(tone);
        if (own) c.multiply(new THREE.Color().fromBufferAttribute(own, k));
        c.toArray(col, k * 3);
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', g.getAttribute('position'));
      out.setAttribute('normal', g.getAttribute('normal'));
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // The leaf kit's place in its atlas; everything else is plain (the white corner).
      out.setAttribute('uv', own ? g.getAttribute('uv') : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      parts.push(out);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.9 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** `winter` = the Midwinter look (parkWinter3d.ts). */
export function buildPondGarden(winter: boolean): PondGarden {
  const group = new THREE.Group();
  group.name = 'pond-garden';

  /** What stands still in many copies: baked into one mesh at the end (one draw call). */
  const still: THREE.InstancedMesh[] = [];
  const lilies: THREE.Matrix4[] = [];
  const lilyTones: string[] = [];
  for (let r = 0; r < LAKE_ROWS; r++) {
    for (let col = 0; col < LAKE_COLS; col++) {
      if (!isWaterCell(col, r)) continue;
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
  still.push(instanced(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 6), mat('walnut'), posts));

  // Bushes and flower bushes of the woodland kit, each kind one instanced mesh.
  const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.9 });
  for (const kind of ['bush', 'bloom'] as const) {
    const at = LAKE_BUSHES.flatMap((b, i) => ((i % 3 === 0) === (kind === 'bloom') ? [placeAt(b.x / U, -0.02, b.y / U - 0.15, 0.78, 0.78, 0.78, hash2(i, 4, 3) * 6.28)] : []));
    if (at.length) still.push(instanced(woodGeometry(kind, 1), leaves, at));
  }

  // Pond decor.
  const reeds: THREE.Matrix4[] = [];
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
    }
  }
  if (reeds.length > 0) {
    const reed = new THREE.CylinderGeometry(0.012, 0.02, 0.7, 4);
    reed.translate(0, 0.35, 0);
    still.push(instanced(reed, mat('forest'), reeds));
    still.push(instanced(new THREE.CapsuleGeometry(0.03, 0.08, 2, 5), mat('walnut'), reeds.map((m) => m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.7, 0)))));
  }

  group.add(baked(still));
  const park = buildParkDress(group, winter);

  const boat = group.children.find((o) => o.userData.bob === true);
  // TOWN 10 DEC (FI-5): the same picture in fewer draw calls: the rowboat's planks are one mesh, and the plain-coloured loose pieces
  // (rocks, lantern post and cap, the island ring, side and underside) share one vertex-colour mesh per shadow flag.
  if (boat) mergeStatic(boat, { palette: true });
  const loose = group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o !== water && paletteFinish(o.material as THREE.Material) !== null);
  mergeInto(loose, group, { palette: true });
  for (const o of loose) o.removeFromParent();
  // MIDWINTER: snow on every top (after the merge, before the catch window: that copies the snowy materials), then the feast's own pieces.
  const feast = winter ? buildParkWinter(group) : null;
  if (winter) {
    const trodden = new Set<THREE.Object3D>([deck, ...(boat ? [boat] : [])]);
    snowCover(group, undefined, new Set<THREE.Object3D>([water, ...(ice ? [ice] : []), ...trodden, ...(feast ? [feast.group] : []), ...park.bare]));
    for (const o of trodden) snowCover(o, SNOW_TRODDEN);
  }
  // F3: what stands in front of a cast opens a window (lakeSee3d.ts); the water, the deck and the boat stay whole.
  cutForCatch(group, new Set<THREE.Object3D>([water, ...(ice ? [ice] : []), deck, ...(boat ? [boat] : [])]), new Set([park.glass]));
  setPosts([...park.posts, ...LAKE_POND_DECOR.filter((d) => d.kind === 'lantern').map((d) => ({ x: d.x / U, z: d.y / U - 0.05 }))]);

  group.addEventListener('removed', () => look.dispose());
  return {
    group,
    update(t, dark) {
      look.setNight(dark);
      park.dusk(dark);
      feast?.update(t, reducedMotion());
      look.setCalm(reducedMotion());
      look.update(t);
      if (boat) {
        boat.position.y = WATER_Y + Math.sin(t * 1.2) * 0.02;
        boat.rotation.z = Math.sin(t * 0.9) * 0.03;
      }
    },
  };
}
