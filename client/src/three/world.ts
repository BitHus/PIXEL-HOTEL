// 3D test: the building (floor, cut-away walls, decor) and the little island around it, from the shared room data.
import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, rectInsideFloor, roomAnnex, type Room, type RoomKind } from '@pixel-hotel/shared';
import { ball, box, cyl, flame, hex, mat, pixelTexture, U } from './kit.ts';
import { barrel } from './models.ts';

const WALL_H = 2.3;
const LOW = 0.12;

interface Wall {
  group: THREE.Group;
  /** Points out of the room. */
  nx: number;
  nz: number;
}

export interface World {
  group: THREE.Group;
  floor: THREE.Mesh[];
  /** Lowers the walls that stand between the camera and the room. */
  cutaway(camX: number, camZ: number, dt: number): void;
  animate(t: number): void;
  windowGlass: THREE.MeshStandardMaterial;
  /** Optional: night (true) or day changed (outdoor fireflies, lanterns). */
  night?(on: boolean): void;
}

/** OUTDOOR kinds (farm, lakeside) build their own ground instead of the tavern building (outdoors/farmScene.ts, lakeScene.ts). */
const OUTDOOR = new Map<RoomKind, (room: Room) => World>();
export function registerWorld(kinds: readonly RoomKind[], build: (room: Room) => World): void {
  for (const k of kinds) OUTDOOR.set(k, build);
}

const planks = pixelTexture(64, (g, rnd) => {
  const tones = [hex('walnut'), '#6b3a34', '#7f453a', '#6e3b35'];
  for (let row = 0; row < 4; row++) {
    g.fillStyle = tones[Math.floor(rnd() * 4)]!;
    g.fillRect(0, row * 16, 64, 16);
    g.fillStyle = hex('outline');
    g.fillRect(0, row * 16, 64, 1);
    g.fillRect((row * 23 + 9) % 64, row * 16, 1, 16);
    g.fillStyle = 'rgba(255,200,150,0.07)';
    for (let i = 0; i < 7; i++) g.fillRect(Math.floor(rnd() * 56), row * 16 + 2 + Math.floor(rnd() * 12), 3 + Math.floor(rnd() * 8), 1);
  }
});

const stones = pixelTexture(64, (g, rnd) => {
  g.fillStyle = hex('dusk');
  g.fillRect(0, 0, 64, 64);
  const tones = [hex('slate'), '#505d7d', '#626f92'];
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      g.fillStyle = tones[Math.floor(rnd() * 3)]!;
      g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
    }
  }
});

function floorMat(tex: THREE.Texture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
}

function wallPiece(nx: number, nz: number, x: number, z: number, i: number, hasWindow: boolean, glass: THREE.Material): Wall {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-nx, -nz);
  // Local +z points into the room.
  box(group, 1.02, 0.75, 0.2, 'walnut', 0, 0, -0.1, 0);
  box(group, 1.02, WALL_H - 0.75, 0.18, i % 2 ? 'sand' : 'tan', 0, 0.75, -0.1, 0);
  box(group, 1.04, 0.1, 0.26, 'oak', 0, 0.74, -0.08);
  box(group, 1.04, 0.14, 0.28, 'walnut', 0, WALL_H - 0.12, -0.08);
  if (i % 3 === 0) box(group, 0.16, WALL_H, 0.26, 'walnut', -0.5, 0, -0.08);
  if (hasWindow) {
    box(group, 0.7, 0.78, 0.26, 'walnut', 0, 1.05, -0.08);
    box(group, 0.54, 0.62, 0.29, glass, 0, 1.13, -0.08, 0);
    box(group, 0.05, 0.64, 0.31, 'walnut', 0, 1.12, -0.08, 0);
    box(group, 0.56, 0.05, 0.31, 'walnut', 0, 1.42, -0.08, 0);
    box(group, 0.82, 0.08, 0.34, 'oak', 0, 1.0, -0.04);
  }
  return { group, nx, nz };
}

function tree(p: THREE.Object3D, x: number, z: number, s: number): THREE.Group {
  const t = new THREE.Group();
  cyl(t, 0.14, 0.22, 1.0, 'walnut', 0, 0, 0, 7);
  for (const [r, y] of [[0.95, 0.8], [0.75, 1.5], [0.5, 2.15]] as const) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 1.1, 8), mat(y > 1.4 ? 'forest' : 'pine'));
    cone.position.y = y + 0.45;
    cone.castShadow = true;
    t.add(cone);
  }
  t.position.set(x, 0, z);
  t.scale.setScalar(s);
  p.add(t);
  return t;
}

export function buildWorld(room: Room): World {
  const outdoor = OUTDOOR.get(room.kind);
  if (outdoor) return outdoor(room);
  const group = new THREE.Group();
  const floor: THREE.Mesh[] = [];
  const walls: Wall[] = [];
  const annex = roomAnnex(room);
  const glass = new THREE.MeshStandardMaterial({ color: hex('gold'), emissive: new THREE.Color(hex('orange')), emissiveIntensity: 1.1, roughness: 0.4 });
  const on = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL });
  const cols = Math.ceil(room.w / U);
  const rows = Math.ceil(room.h / U);
  const doorCx = doorX(room) / U;
  const doorZ = doorY(room) / U;
  const planksGeo = new THREE.BoxGeometry(1, 0.2, 1);
  const wood = floorMat(planks);
  const stone = floorMat(stones);
  planks.repeat.set(0.5, 0.5);
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!on(c, r)) continue;
      const inAnnex = annex && (c + 0.5) * U > annex.x && (c + 0.5) * U < annex.x + annex.w && (r + 0.5) * U > annex.y && (r + 0.5) * U < annex.y + annex.h;
      const tile = new THREE.Mesh(planksGeo, inAnnex ? stone : wood);
      tile.position.set(c + 0.5, -0.1, r + 0.5);
      tile.receiveShadow = true;
      group.add(tile);
      floor.push(tile);
      // Foundation under the cell.
      box(group, 1, 0.45, 1, 'night', c + 0.5, -0.65, r + 0.5, 0);
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (on(c + dx, r + dz)) continue;
        const x = c + 0.5 + dx * 0.5;
        const z = r + 0.5 + dz * 0.5;
        if (dz === 1 && Math.abs(r + 1 - doorZ) < 0.1 && Math.abs(c + 0.5 - doorCx) < 1) continue;
        const w = wallPiece(dx, dz, x, z, n, n % 4 === 2, glass);
        n++;
        walls.push(w);
        group.add(w.group);
      }
    }
  }

  // The front door: posts, lintel, a hanging sign and two lanterns.
  // Everything tall here is part of the front wall: it lowers with it, so it never hides whoever stands in the doorway.
  const front = new THREE.Group();
  group.add(front);
  walls.push({ group: front, nx: 0, nz: 1 });
  for (const sx of [-1.08, 1.08]) {
    box(front, 0.2, 1.9, 0.3, 'walnut', doorCx + sx, 0, doorZ + 0.08);
    box(front, 0.16, 0.24, 0.16, mat('gold', 1.4), doorCx + sx * 1.14, 1.35, doorZ + 0.3);
  }
  const sign = new THREE.Group();
  sign.position.set(doorCx + 1.9, 1.9, doorZ + 0.55);
  box(sign, 0.04, 0.34, 0.04, 'ink', -0.28, -0.34, 0);
  box(sign, 0.04, 0.34, 0.04, 'ink', 0.28, -0.34, 0);
  box(sign, 0.84, 0.54, 0.09, 'oak', 0, -0.86, 0);
  cyl(sign, 0.13, 0.13, 0.12, 'gold', -0.04, -0.72, 0.01).rotation.x = Math.PI / 2;
  box(front, 1.1, 0.1, 0.1, 'ink', doorCx + 1.5, 1.9, doorZ + 0.55);
  front.add(sign);
  box(group, 1.9, 0.06, 0.9, 'crimson', doorCx, 0.0, doorZ - 0.55);

  // The hearth stands outside the west wall's inner face; its chimney smokes.
  const hearth = new THREE.Group();
  const hz = doorZ - 2.6;
  hearth.position.set(0.34, 0, hz);
  box(hearth, 0.66, 1.25, 1.9, 'slate', 0, 0, 0, 0.1);
  box(hearth, 0.3, 0.78, 1.15, 'ink', 0.22, 0.08, 0);
  box(hearth, 0.86, 0.16, 2.1, 'walnut', 0.06, 1.25, 0);
  box(hearth, 0.46, 1.8, 0.9, 'slate', -0.08, 1.4, 0, 0.08);
  for (const [z, s] of [[-0.25, 0.17], [0.05, 0.25], [0.3, 0.14]] as const) flame(hearth, 0.36, 0.16, z, s);
  const fire = new THREE.PointLight(hex('orange'), 12, 9, 1.4);
  fire.position.set(0.9, 0.7, 0);
  fire.castShadow = true;
  fire.shadow.mapSize.set(512, 512);
  fire.shadow.bias = -0.01;
  hearth.add(fire);
  group.add(hearth);

  const smoke = Array.from({ length: 9 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ color: hex('silver'), transparent: true, depthWrite: false }));
    m.userData.phase = i / 9;
    group.add(m);
    return m;
  });

  // The island.
  const cx = room.w / U / 2;
  const cz = room.h / U / 2;
  const radius = Math.hypot(cx, cz) + 3.4;
  cyl(group, radius, radius - 0.4, 0.5, 'forest', cx, -1.15, cz, 40).castShadow = false;
  cyl(group, radius - 0.4, radius * 0.45, 3.2, 'walnut', cx, -4.35, cz, 11);
  cyl(group, radius * 0.45, 0.2, 2.2, 'outline', cx, -6.55, cz, 9);
  const outside = new THREE.Group();
  outside.position.y = -0.65;
  group.add(outside);
  let seed = 11;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const trees: THREE.Group[] = [];
  for (let i = 0; i < 170; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * (radius - 0.6);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (x > -1 && x < cx * 2 + 1 && z > -1 && z < cz * 2 + 1) continue;
    if (Math.abs(x - doorCx) < 1.4 && z > doorZ) continue;
    if (i % 7 === 0 && d > radius - 2.6) trees.push(tree(outside, x, z, 0.7 + rnd() * 0.6));
    else if (i % 11 === 0) ball(outside, 0.22 + rnd() * 0.25, 'steel', x, 0.1, z, 0);
    else if (i % 5 === 0) ball(outside, 0.08, (['rose', 'butter', 'cream'] as const)[i % 3]!, x, 0.14, z, 0);
    else ball(outside, 0.1 + rnd() * 0.14, 'green', x, 0.02, z, 0).scale.y = 0.6;
  }
  for (let z = doorZ + 0.7; Math.hypot(0, z - cz) < radius - 0.5; z += 0.75) box(outside, 1.1 + rnd() * 0.3, 0.08, 0.55, 'tan', doorCx + (rnd() - 0.5) * 0.35, 0, z);
  barrel(outside, doorCx - 2.2, 0, doorZ + 0.9);
  barrel(outside, doorCx - 3.0, 0, doorZ + 0.8, 0.8);

  const fireflies = Array.from({ length: 26 }, () => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), mat('butter', 3));
    m.userData = { a: rnd() * 7, d: radius * (0.65 + rnd() * 0.3), h: 0.3 + rnd() * 2, s: 0.05 + rnd() * 0.1 };
    group.add(m);
    return m;
  });

  return {
    group,
    floor,
    windowGlass: glass,
    cutaway(camX, camZ, dt) {
      const len = Math.hypot(camX, camZ) || 1;
      for (const w of walls) {
        const target = (w.nx * camX + w.nz * camZ) / len > 0.18 ? LOW : 1;
        w.group.scale.y += (target - w.group.scale.y) * Math.min(1, dt * 9);
      }
    },
    animate(t) {
      sign.rotation.x = Math.sin(t * 1.3) * 0.09;
      for (const m of smoke) {
        const k = (t * 0.14 + (m.userData.phase as number)) % 1;
        m.position.set(0.26 + k * 0.9 + Math.sin(k * 9) * 0.12, 3.35 + k * 2.4, hz + Math.sin(k * 6) * 0.15);
        m.scale.setScalar(0.5 + k * 1.3);
        (m.material as THREE.MeshStandardMaterial).opacity = 0.32 * (1 - k);
      }
      for (const [i, tr] of trees.entries()) tr.rotation.z = Math.sin(t * 0.9 + i) * 0.025;
      for (const m of fireflies) {
        const d = m.userData as { a: number; d: number; h: number; s: number };
        m.position.set(cx + Math.cos(d.a + t * d.s) * d.d, d.h + Math.sin(t * 1.4 + d.a) * 0.25 - 0.4, cz + Math.sin(d.a + t * d.s) * d.d);
      }
    },
  };
}
