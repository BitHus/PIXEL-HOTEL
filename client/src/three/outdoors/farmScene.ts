// 3D FARM ground (room kind 'farm'): grass with variety, the painted SOIL cells as tilled beds (room.floorCells, shared isSoil),
// a wooden fence round the field with a gap at the door, a hedge along the back, butterflies by day and fireflies at night, and the
// island around it. Blocks and plants are drawn by three/blocks/ (they work in every room). Instanced: about 15 draw calls. No rules.
import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, isSoil, rectInsideFloor, type Room } from '@pixel-hotel/shared';
import { grassField, paintField } from '../fx/surfaceTiles.ts';
import { hex, mat, pixelTexture, reducedMotion, U } from '../kit.ts';
import { buildFarmPond, nearFarmPond } from './farmPond3d.ts';
import type { World } from '../world.ts';
import { innDoorCells } from '../room/doorCells.ts';
import { parkWinter, snowCover } from './parkWinter3d.ts';
import { Fireflies, flowerMesh, Flyers, forest, hash2, instanced, islandAround, placeAt, ringSpots, tuftMesh } from './outdoorKit.ts';

/** The tilled bed is this high above the grass (plants stand on blocks/blockLayout SOIL_TOP). */
const SOIL_H = 0.06;

/** SURFACES 24 DEC: one calm green with broad patches and fans of blades (it was a visible board of cells). One 256 px tile over 8 x 8 cells. */
function grassTexture(cols: number, rows: number): THREE.CanvasTexture {
  const t = pixelTexture(256, (g) => paintField(g, grassField(256, 256, 64, 5), { body: '#58a04e', shade: '#265c42', lit: '#63c74d', gap: '#265c42', accent: '#5fae50' }));
  t.repeat.set(cols / 8, rows / 8);
  t.anisotropy = 4;
  return t;
}

/** Tilled earth: two soft ridges a cell with a lit top and a dark furrow, a few clods. No grit, no pebbles (24 DEC: they flickered on a phone). */
const soilTex = pixelTexture(32, (g) => {
  for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) {
    const k = (y + Math.round(Math.sin((x / 32) * Math.PI * 2 + (y >> 4) * 2.1) * 1.3) + 32) % 16;
    g.fillStyle = k < 2 ? '#7a5a46' : k < 6 ? '#63463a' : k < 11 ? '#553b31' : k < 13 ? '#463029' : '#35241f';
    g.fillRect(x, y, 1, 1);
  }
  for (const [x, y] of [[4, 4], [19, 3], [27, 21], [10, 20]] as const) {
    g.fillStyle = '#463029';
    g.fillRect(x, y + 1, 4, 2);
    g.fillStyle = '#7a5a46';
    g.fillRect(x, y, 3, 1);
  }
});

/** One cell of tilled bed: the earth lies in three soft ridges along x, so a row of cells reads as ploughed furrows. `SOIL_H` = its middle height. */
function ridgeGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 1, 12).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, SOIL_H / 2 + Math.cos(p.getZ(i) * Math.PI * 6) * -0.032);
  g.computeVertexNormals();
  return g;
}

/** The bed's sides: the same earth, darker, no wood. */
const soilSideTex = pixelTexture(16, (g, rnd) => {
  g.fillStyle = '#3a241c';
  g.fillRect(0, 0, 16, 16);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = rnd() > 0.5 ? '#2c1c17' : '#4a3024';
    g.fillRect(Math.floor(rnd() * 13), Math.floor(rnd() * 15), 3, 2);
  }
});

export function buildFarmWorld(room: Room, winter = parkWinter()): World {
  const group = new THREE.Group();
  const cols = Math.ceil(room.w / BUILD_CELL);
  const rows = Math.ceil(room.h / BUILD_CELL);
  const w = room.w / U;
  const h = room.h / U;
  const on = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL });

  // The field: one plane (the floor the taps hit).
  const fieldMat = new THREE.MeshStandardMaterial({ map: grassTexture(cols, rows), roughness: 0.95 });
  fieldMat.userData.ownTexture = true; // room/roomView.ts frees this material and its canvas texture when the farm world is swapped out (CP3)
  const field = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), fieldMat);
  field.position.set(w / 2, 0, h / 2);
  field.receiveShadow = true;
  group.add(field);

  // Soil beds: one instanced box, a little raised, with a darker rim.
  const soil: THREE.Matrix4[] = [];
  const tufts: { x: number; z: number; k: number }[] = [];
  const flowers: { x: number; z: number; k: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!on(c, r)) continue;
      if (isSoil(room, c, r)) {
        soil.push(placeAt(c + 0.5, SOIL_H / 2, r + 0.5, 1, 1, 1)); // whole cells: one patch of earth, no plank seams
        continue;
      }
      const k = hash2(c, r, 1);
      if (k < 0.35) tufts.push({ x: c + 0.2 + hash2(c, r, 2) * 0.6, z: r + 0.2 + hash2(c, r, 4) * 0.6, k: hash2(c, r, 9) });
      else if (k > 0.93) flowers.push({ x: c + 0.3 + hash2(c, r, 2) * 0.4, z: r + 0.3 + hash2(c, r, 4) * 0.4, k: hash2(c, r, 12) });
    }
  }
  let beds: THREE.Group | null = null;
  if (soil.length > 0) {
    const soilMat = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1 });
    const sideMat = new THREE.MeshStandardMaterial({ map: soilSideTex, roughness: 1 });
    group.add(beds = new THREE.Group());
    beds.add(instanced(new THREE.BoxGeometry(1, SOIL_H * 0.6, 1), sideMat, soil, undefined, false), instanced(ridgeGeometry(), soilMat, soil, undefined, false));
  }
  if (tufts.length > 0) group.add(tuftMesh(tufts));
  if (flowers.length > 0 && !winter) group.add(flowerMesh(flowers));

  // Fence round the field (posts + two rails per edge), a gap at the door; the back edge is a hedge.
  const doorCx = doorX(room) / U;
  const doorZ = doorY(room) / U;
  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  const hedge: THREE.Matrix4[] = [];
  const hedgeTops: THREE.Matrix4[] = [];
  const doorCells = innDoorCells(room);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!on(c, r)) continue;
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (on(c + dx, r + dz)) continue;
        const x = c + 0.5 + dx * 0.5;
        const z = r + 0.5 + dz * 0.5;
        if (dz === 1 && Math.abs(r + 1 - doorZ) < 0.1 && Math.abs(c + 0.5 - doorCx) < 1) continue;
        if (dz === -1 && doorCells.has(`${c},${r}`)) {
          // DOOR GLITCH (2 Dec): the hedge and its bushes poked through the garden door; behind a door it sits back, no bushes.
          hedge.push(placeAt(x, 0.35, z - 0.3, 1.02, 0.7, 0.5));
          continue;
        }
        if (dz === -1) {
          hedge.push(placeAt(x, 0.35, z - 0.15, 1.02, 0.7, 0.5));
          hedgeTops.push(placeAt(x + (hash2(c, r, 21) - 0.5) * 0.3, 0.72, z - 0.15, 0.3 + hash2(c, r, 22) * 0.12));
          continue;
        }
        const along = dz === 0; // a side edge runs along z
        const yaw = along ? Math.PI / 2 : 0;
        posts.push(placeAt(x + (along ? 0 : -0.5), 0.3, z + (along ? -0.5 : 0), 1));
        for (const y of [0.22, 0.44]) rails.push(placeAt(x, y, z, 1, 1, 1, yaw));
      }
    }
  }
  // Door posts: two taller posts either side of the gap.
  for (const sx of [-1, 1]) posts.push(placeAt(doorCx + sx, 0.42, doorZ, 1.2, 1.4, 1.2));
  group.add(instanced(new THREE.BoxGeometry(0.12, 0.6, 0.12), mat('oak'), posts));
  group.add(instanced(new THREE.BoxGeometry(1.0, 0.07, 0.05), mat('oak'), rails));
  if (hedge.length > 0) {
    group.add(instanced(new THREE.BoxGeometry(1, 1, 1), mat('forest'), hedge));
    group.add(instanced(new THREE.IcosahedronGeometry(1, 1), mat('green'), hedgeTops));
  }

  // The island round the field: trees near the rim, tufts, a path from the door.
  const radius = islandAround(group, w, h);
  // WT1: a small pond on the island beside the field (outdoors/farmPond3d.ts, the shared water look); no trees or tufts stand in it.
  const pond = buildFarmPond(group, w, h);
  const outside = ringSpots(w, h, radius, 70, 31, (x, z) => !(Math.abs(x - doorCx) < 1.3 && z > doorZ) && !nearFarmPond(w, h, x, z));
  group.add(forest(outside.filter((s) => s.k > 0.72).map((s) => ({ x: s.x, z: s.z, s: 0.7 + s.k * 0.5 })), 4));
  group.add(tuftMesh(outside.filter((s) => s.k <= 0.72)));
  // Flat grey stepping stones, each a little different (they were pink planks).
  const path: THREE.Matrix4[] = [];
  const pathTones: string[] = [];
  for (let z = doorZ + 0.6, i = 0; z < h / 2 + radius - 0.6; z += 0.62, i++) {
    path.push(placeAt(doorCx + (hash2(i, 1, 40) - 0.5) * 0.4, 0.012, z, 0.42 + hash2(i, 2, 40) * 0.12, 1, 0.26 + hash2(i, 4, 40) * 0.05, (hash2(i, 3, 40) - 0.5) * 0.7));
    pathTones.push(['#8f959c', '#a3a8ad', '#7f868f'][i % 3]!);
  }
  const steps = instanced(new THREE.CylinderGeometry(0.92, 1, 0.05, 8), new THREE.MeshStandardMaterial({ roughness: 0.95 }), path, pathTones, false);
  group.add(steps);
  // MIDWINTER (25 Dec): the season of the town here too: pillows on the trees, snow on the field and round it; bed, steps and pond stay clear.
  if (winter) {
    const clear = new Set<THREE.Object3D>([field, steps, ...(beds ? [beds] : [])]);
    group.traverse((o) => { if (o.name === 'farm-pond') clear.add(o); });
    snowCover(group, undefined, clear);
    snowCover(field, 0.8);
  }

  // Life: butterflies over the field, fireflies at night.
  const flyers = new Flyers([{ x: w * 0.3, z: h * 0.4 }, { x: w * 0.7, z: h * 0.6 }, { x: w * 0.5, z: h * 0.25 }], [hex('butter'), hex('white'), hex('orchid')], 2.2);
  const fireflies = new Fireflies({ x0: 0, z0: 0, x1: w, z1: h }, 22, 5);
  group.add(flyers.group, fireflies.group);
  let isNight = true;

  return {
    group,
    floor: [field],
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway() {},
    animate(t) {
      pond.setCalm(reducedMotion());
      pond.update(t);
      if (!isNight) flyers.update(t);
      else fireflies.update(t);
    },
    night(n) {
      isNight = n;
      pond.setNight(n);
      flyers.group.visible = !n && !winter;
      fireflies.group.visible = n && !winter;
    },
  };
}
