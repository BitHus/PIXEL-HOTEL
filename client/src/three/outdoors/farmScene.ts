// 3D FARM ground (room kind 'farm'): grass with variety, the painted SOIL cells as tilled beds (room.floorCells, shared isSoil),
// a wooden fence round the field with a gap at the door, a hedge along the back, butterflies by day and fireflies at night, and the
// island around it. Blocks and plants are drawn by three/blocks/ (they work in every room). Instanced: about 15 draw calls. No rules.
import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, isSoil, rectInsideFloor, type Room } from '@pixel-hotel/shared';
import { hex, mat, pixelTexture, reducedMotion, U } from '../kit.ts';
import { buildFarmPond, nearFarmPond } from './farmPond3d.ts';
import type { World } from '../world.ts';
import { innDoorCells } from '../room/doorCells.ts';
import { Fireflies, flowerMesh, Flyers, forest, hash2, instanced, islandAround, placeAt, ringSpots, tuftMesh } from './outdoorKit.ts';

/** The tilled bed is this high above the grass (plants stand on blocks/blockLayout SOIL_TOP). */
const SOIL_H = 0.06;

/** Grass per cell: three greens with small flecks (one texture over the whole field, 16 texels per cell). */
function grassTexture(cols: number, rows: number): THREE.CanvasTexture {
  const px = 16;
  const canvas = document.createElement('canvas');
  canvas.width = cols * px;
  canvas.height = rows * px;
  const g = canvas.getContext('2d')!;
  // Close greens (no checkerboard), a rare lighter cell.
  const tones = ['#5aa84a', '#56a246', '#5eae4d', '#6cbc52'];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = hash2(c, r, 3);
      g.fillStyle = tones[k < 0.45 ? 0 : k < 0.75 ? 1 : k < 0.95 ? 2 : 3]!;
      g.fillRect(c * px, r * px, px, px);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = hash2(c * 9 + i, r, 5) > 0.5 ? 'rgba(255,255,200,0.12)' : 'rgba(20,60,30,0.14)';
        g.fillRect(c * px + Math.floor(hash2(c, r * 7 + i, 6) * 14), r * px + Math.floor(hash2(c * 3 + i, r, 8) * 14), 2, 1);
      }
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  return t;
}

/** Tilled earth (RUN 3D-1 #11: it read as a wooden deck): crumbly dark-brown clods, uneven ridge-and-furrow rows with a lit
 * top and a shadowed groove, a few pebbles and straw bits; no straight plank lines. */
const soilTex = pixelTexture(32, (g, rnd) => {
  g.fillStyle = '#4a3024';
  g.fillRect(0, 0, 32, 32);
  // Grain: clods of four close earth tones.
  const clods = ['#3f281f', '#553728', '#5e3e2c', '#462d22'];
  for (let i = 0; i < 140; i++) {
    g.fillStyle = clods[Math.floor(rnd() * clods.length)]!;
    g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1 + Math.floor(rnd() * 2), 1);
  }
  // Ridges: two per texture, wavy, lit on top (light top-left) and a dark furrow under them.
  for (const y0 of [6, 22]) {
    for (let x = 0; x < 32; x++) {
      const y = y0 + Math.round(Math.sin((x / 32) * Math.PI * 2 + y0) * 1.2 + (rnd() - 0.5));
      g.fillStyle = '#2b1b17';
      g.fillRect(x, y + 3, 1, 2);
      g.fillStyle = '#6f4a33';
      g.fillRect(x, y, 1, 2);
      if (rnd() > 0.35) {
        g.fillStyle = '#87603f';
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  // Pebbles and straw.
  for (let i = 0; i < 5; i++) {
    g.fillStyle = rnd() > 0.5 ? '#8b9bb4' : '#c0cbdc';
    g.fillRect(Math.floor(rnd() * 31), Math.floor(rnd() * 31), 1, 1);
  }
  for (let i = 0; i < 3; i++) {
    g.fillStyle = '#c28d4f';
    g.fillRect(Math.floor(rnd() * 30), Math.floor(rnd() * 31), 2, 1);
  }
});

/** The bed's sides: the same earth, darker, no wood. */
const soilSideTex = pixelTexture(16, (g, rnd) => {
  g.fillStyle = '#3a241c';
  g.fillRect(0, 0, 16, 16);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = rnd() > 0.5 ? '#2c1c17' : '#4a3024';
    g.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
  }
});

export function buildFarmWorld(room: Room): World {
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
  if (soil.length > 0) {
    const soilMat = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1 });
    const sideMat = new THREE.MeshStandardMaterial({ map: soilSideTex, roughness: 1 });
    group.add(instanced(new THREE.BoxGeometry(1, SOIL_H, 1), [sideMat, sideMat, soilMat, sideMat, sideMat, sideMat], soil, undefined, false));
  }
  if (tufts.length > 0) group.add(tuftMesh(tufts));
  if (flowers.length > 0) group.add(flowerMesh(flowers));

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
  const path: THREE.Matrix4[] = [];
  for (let z = doorZ + 0.6, i = 0; z < h / 2 + radius - 0.6; z += 0.7, i++) path.push(placeAt(doorCx + (hash2(i, 1, 40) - 0.5) * 0.3, 0.005, z, 1.1 + hash2(i, 2, 40) * 0.3, 1, 0.55));
  group.add(instanced(new THREE.BoxGeometry(1, 0.02, 1), mat('tan'), path, undefined, false));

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
      flyers.group.visible = !n;
      fireflies.group.visible = n;
    },
  };
}
