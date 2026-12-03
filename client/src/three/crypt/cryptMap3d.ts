// 3D crypt floor view: the DungeonMap (shared/src/dungeon) as INSTANCED floor tiles and wall blocks (only walls that touch the floor),
// wall torches (instanced brackets and flames), props and landmarks by look (cryptModels.ts) MERGED per 8 x 8 block chunk, the stairs
// down and the chests (lids open on the 'chest' event). Only seen blocks are drawn (FogMemory.seen); the rest stays black. Walls
// between the avatar and the camera drop to a stub (cryptLayout.wallCut). A small pool of warm point lights goes to the fires nearest
// the avatar (fixed count: no shader recompiles). Draws only: the rules are in shared/.
import * as THREE from 'three';
import type { DungeonRun } from '@pixel-hotel/shared';
import { hex, pixelTexture } from '../kit.ts';
import { flameInstanced } from '../fx/flame3d.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { CRYPT_WALL_FRONT, CRYPT_WALL_H, CRYPT_WALL_STUB, cellHash, frontWall, floorCells, gateAcrossX, lowWall, propBurns, propFloorCells, propLook, torchCells, wallCells, wallCut, type Cell } from './cryptLayout.ts';
import { buildChest, buildProp, buildStairs, type Fire } from './cryptModels.ts';

const FIRE_LIGHTS = 4;
const CHUNK = 8;

const tileGeo = new THREE.BoxGeometry(1, 0.06, 1).translate(0, -0.03, 0);
const wallGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const bracketGeo = new THREE.BoxGeometry(0.1, 0.34, 0.12).translate(0, 0.17, 0);
/** The wall torch flames: the chunky layered flame (fx/flame3d.ts), instanced; matrices flicker them, the shader sways them. */
function cryptFlames(): THREE.InstancedMesh {
  const m = flameInstanced(0.15, 64);
  m.count = 0;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  return m;
}

function stoneTexture(base: string, line: string, spot: string, bricks: boolean): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = spot;
    for (let i = 0; i < 26; i++) g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 2, 1);
    g.fillStyle = line;
    if (bricks) {
      for (let y = 0; y < 32; y += 8) {
        g.fillRect(0, y, 32, 1);
        for (let x = (y / 8) % 2 ? 4 : 12; x < 32; x += 16) g.fillRect(x, y, 1, 8);
      }
    } else {
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      g.fillRect(0, 16, 16, 1);
      g.fillRect(16, 9, 1, 23);
    }
  });
}

/** RUN 3D-3 #6: the cap of every wall (cut stub, front wall, full wall): dark rubble fill inside a light stone rim, so a cut wall
 *  reads as the top of a wall (like a cut-away), never as a navy table or raised floor. Light from the top-left. */
function wallCapTexture(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    // A solid pale stone top (clearly lighter than the floor, never a hole), with a light top-left rim and a dark seam at the outer edge.
    g.fillStyle = '#6a7898';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#5a6988';
    for (let i = 0; i < 34; i++) g.fillRect(2 + Math.floor(rnd() * 27), 2 + Math.floor(rnd() * 27), 2 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 2));
    g.fillStyle = '#7f8eac';
    for (let i = 0; i < 16; i++) g.fillRect(2 + Math.floor(rnd() * 27), 2 + Math.floor(rnd() * 27), 2, 1);
    g.fillStyle = '#4a5578';
    g.fillRect(0, 30, 32, 2);
    g.fillRect(30, 0, 2, 32);
    g.fillStyle = '#c0cbdc';
    g.fillRect(0, 0, 32, 2);
    g.fillRect(0, 0, 2, 32);
  });
}

/**
 * RUN 3D-5 #10: the cap of a LOW wall (a cut stub or a front wall, cryptLayout.lowWall). A pale top at knee height read as a floor tile
 * or a table the avatar stood on; a cut-away shows the wall's INSIDE: near-black (the void beyond the room) inside a bright stone rim,
 * so it reads as the edge of the wall, never as somewhere to walk. Light from the top-left.
 */
function lowCapTexture(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    g.fillStyle = '#0c0a16';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#16142a';
    for (let i = 0; i < 18; i++) g.fillRect(6 + Math.floor(rnd() * 20), 6 + Math.floor(rnd() * 20), 2, 1);
    g.fillStyle = '#5a6988';
    g.fillRect(0, 28, 32, 4);
    g.fillRect(28, 0, 4, 32);
    g.fillStyle = '#c0cbdc';
    g.fillRect(0, 0, 32, 4);
    g.fillRect(0, 0, 4, 32);
  });
}

/** RUN 3D-3 #6: floor patches (3 x 3 blocks) get one of a few stone tones so big rooms are no longer one sea of slabs. */
const FLOOR_TONES: readonly [number, number, number][] = [
  [1, 1, 1],
  [0.86, 0.92, 1.08],
  [0.94, 1.04, 0.88],
  [1.08, 0.97, 0.92],
  [0.8, 0.82, 0.9],
];

/** Pools of warm light on the floor (baked look: one additive radial gradient, instanced: one draw call, no extra lights). */
function poolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function instanced(geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cap: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, m, Math.max(1, cap));
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

interface Chunk {
  group: THREE.Group;
  cells: number[];
}

interface FireSpot {
  x: number;
  y: number;
  z: number;
  cell: number;
}

export class CryptMap3d {
  readonly group = new THREE.Group();
  private readonly floorMat = new THREE.MeshStandardMaterial({ map: stoneTexture('#2c3350', '#1c1a30', '#3e4870', false), roughness: 1 });
  private readonly wallMats: THREE.MeshStandardMaterial[];
  private floor = instanced(tileGeo, this.floorMat, 1);
  private walls = instanced(wallGeo, new THREE.MeshBasicMaterial(), 1);
  /** RUN 3D-5 #10: cut stubs and front walls (one more draw call), with the dark cut-away cap. */
  private readonly lowWallMats: THREE.MeshStandardMaterial[];
  private lowWalls = instanced(wallGeo, new THREE.MeshBasicMaterial(), 1);
  private readonly brackets = instanced(bracketGeo, new THREE.MeshStandardMaterial({ color: hex('dusk'), roughness: 0.6, metalness: 0.4 }), 64);
  private readonly flames = cryptFlames();
  private readonly poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), color: '#8a5a2c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private pools = instanced(poolGeo, this.poolMat, 1);
  private readonly lights: THREE.PointLight[] = [];
  private readonly floorsAt: Cell[] = [];
  private wallsAt: Cell[] = [];
  private torches: Cell[] = [];
  private fires: FireSpot[] = [];
  private chunks: Chunk[] = [];
  private readonly stairs = new THREE.Group();
  private readonly chests = new Map<number, { root: THREE.Group; lid: THREE.Object3D; open: number; cell: number }>();
  private cols = 1;
  private key = '';
  private cutKey = '';
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly tint = new THREE.Color();
  /** A soft cool fill on the camera side of the avatar (its face and back never go near-black, RUN 3D-3 #6). */
  private readonly fill = new THREE.PointLight('#c0cbdc', 0, 2.8, 1.6);
  /** The exit's own cold glow (on while the stairs are seen). */
  private readonly stairLight = new THREE.PointLight('#2ce8f5', 0, 4, 1.5);
  private stairBeam: THREE.MeshBasicMaterial | null = null;
  private g = { x: 0, z: 1 };

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    const side = new THREE.MeshStandardMaterial({ map: stoneTexture('#323a5c', '#222440', '#445078', true), roughness: 1 });
    // RUN 3D-1 #6: walls lighter than the floor and a light cap, so walls, floor and pillar tops read apart (all Endesga blues).
    const capMap = wallCapTexture();
    const top = new THREE.MeshStandardMaterial({ map: capMap, emissiveMap: capMap, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 1 });
    this.wallMats = [side, side, top, side, side, side];
    const lowMap = lowCapTexture();
    // The rim glows a little (emissive map = the cap), the dark inside stays dark.
    const lowTop = new THREE.MeshStandardMaterial({ map: lowMap, emissiveMap: lowMap, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 1 });
    this.lowWallMats = [side, side, lowTop, side, side, side];
    this.stairBeam = buildStairs(this.stairs);
    this.stairLight.position.set(0, 0.9, 0);
    this.stairs.add(this.stairLight);
    this.pools.renderOrder = 1;
    this.group.add(this.brackets, this.flames, this.stairs, this.fill);
    for (let i = 0; i < FIRE_LIGHTS; i++) {
      const l = new THREE.PointLight(hex('orange'), 0, 6, 1.6);
      this.lights.push(l);
      this.group.add(l);
    }
  }

  /** A new floor (enter, deeper): instance meshes sized to it, props merged per chunk, stairs and chests placed. */
  setFloor(run: DungeonRun): void {
    const m = run.map;
    this.cols = m.cols;
    this.group.remove(this.floor, this.walls, this.lowWalls);
    this.floor.dispose();
    this.walls.dispose();
    this.lowWalls.dispose();
    this.floorsAt.length = 0;
    this.floorsAt.push(...floorCells(m), ...propFloorCells(m));
    this.wallsAt = wallCells(m);
    this.floor = instanced(tileGeo, this.floorMat, this.floorsAt.length);
    this.walls = instanced(wallGeo, this.wallMats, this.wallsAt.length);
    this.lowWalls = instanced(wallGeo, this.lowWallMats, this.wallsAt.length);
    this.group.add(this.floor, this.walls, this.lowWalls);
    this.torches = torchCells(m);
    this.fires = this.torches.map((t) => ({ x: t.c + 0.5, y: 1.25, z: t.r + 1.02, cell: (t.r + 1) * m.cols + t.c }));
    for (const ch of this.chunks) this.group.remove(ch.group);
    this.chunks = [];
    const byChunk = new Map<string, Chunk>();
    for (const d of m.decor ?? []) {
      const look = propLook(d.kind);
      const k = `${Math.floor(d.c / CHUNK)},${Math.floor(d.r / CHUNK)}`;
      let ch = byChunk.get(k);
      if (!ch) byChunk.set(k, (ch = { group: new THREE.Group(), cells: [] }));
      const g = new THREE.Group();
      g.position.set(d.c + 0.5, 0, d.r + 0.5);
      // Small turns for loose decor; gates and wall pieces keep their line.
      if (look !== 'gate' && look !== 'door' && look !== 'shelf' && look !== 'banner' && look !== 'web') g.rotation.y = ((cellHash(d.c, d.r, 3) % 8) / 8) * Math.PI * 2;
      const fires: Fire[] = buildProp(g, look, cellHash(d.c, d.r, 1), look === 'gate' ? gateAcrossX(m, d) : true);
      ch.group.add(g);
      ch.cells.push(d.r * m.cols + d.c);
      if (propBurns(look)) {
        g.updateMatrixWorld(true);
        for (const f of fires) {
          const p = g.localToWorld(new THREE.Vector3(f.x, f.y, f.z));
          this.fires.push({ x: p.x, y: p.y + 0.15, z: p.z, cell: d.r * m.cols + d.c });
        }
      }
    }
    for (const ch of byChunk.values()) {
      ch.group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = false;
      });
      mergeStatic(ch.group);
      ch.group.visible = false;
      this.group.add(ch.group);
      this.chunks.push(ch);
    }
    this.group.remove(this.pools);
    this.pools.dispose();
    this.pools = instanced(poolGeo, this.poolMat, this.fires.length + 1);
    this.pools.renderOrder = 1;
    this.group.add(this.pools);
    this.stairs.position.set(m.exit.c + 0.5, 0, m.exit.r + 0.5);
    this.stairs.visible = false;
    for (const c of this.chests.values()) this.group.remove(c.root);
    this.chests.clear();
    for (const c of run.chests) {
      const root = buildChest(c.kind);
      root.position.set(c.x / 32, 0, c.y / 32);
      root.rotation.y = ((cellHash(c.id, 7) % 4) - 1.5) * 0.15;
      this.group.add(root);
      this.chests.set(c.id, { root, lid: root.getObjectByName('lid')!, open: c.opened ? 1 : 0, cell: Math.floor(c.y / 32) * m.cols + Math.floor(c.x / 32) });
    }
    this.key = '';
    this.cutKey = '';
  }

  /** A chest opened: its lid swings up (the loot pop is drawn by the caller). */
  openChest(id: number): void {
    const c = this.chests.get(id);
    if (c && c.open === 0) c.open = 0.001;
  }

  /** A mimic woke: the chest leaves (the enemy view takes its place). */
  removeChest(id: number): void {
    const c = this.chests.get(id);
    if (c) this.group.remove(c.root);
    this.chests.delete(id);
  }

  /** Chest positions (units) for picking and the loot pop. */
  chestAt(id: number): THREE.Vector3 | null {
    return this.chests.get(id)?.root.position ?? null;
  }

  /** Rebuilds the instances when the seen set grows or the avatar moves a half block (the cut-away). */
  refresh(run: DungeonRun, seen: ReadonlySet<number>, avatar: { x: number; z: number }, g: { x: number; z: number }): void {
    this.g = g;
    const key = `${run.map.n}|${seen.size}`;
    const cutKey = `${key}|${Math.floor(avatar.x * 2)},${Math.floor(avatar.z * 2)},${g.x.toFixed(2)},${g.z.toFixed(2)}`;
    if (key !== this.key) {
      this.key = key;
      let n = 0;
      for (const f of this.floorsAt) {
        if (!seen.has(f.r * this.cols + f.c)) continue;
        this.m.makeTranslation(f.c + 0.5, 0, f.r + 0.5);
        this.floor.setMatrixAt(n, this.m);
        const h = 0.82 + (cellHash(f.c, f.r, 2) % 5) * 0.05;
        const tone = FLOOR_TONES[cellHash(Math.floor(f.c / 3), Math.floor(f.r / 3), 9) % FLOOR_TONES.length]!;
        this.floor.setColorAt(n, this.tint.setRGB(tone[0] * h, tone[1] * h, tone[2] * h));
        n++;
      }
      this.floor.count = n;
      this.floor.instanceMatrix.needsUpdate = true;
      if (this.floor.instanceColor) this.floor.instanceColor.needsUpdate = true;
      let t = 0;
      for (const c of this.torches) {
        if (!seen.has((c.r + 1) * this.cols + c.c) || t >= 64) continue;
        this.m.makeTranslation(c.c + 0.5, 0.95, c.r + 1.04);
        this.brackets.setMatrixAt(t++, this.m);
      }
      // Light pools: one soft warm disc on the floor at every seen fire (wall torches throw theirs out into the room), plus the cold exit glow.
      let pn = 0;
      for (const f of this.fires) {
        if (!seen.has(f.cell) || pn >= this.fires.length) continue;
        const wall = f.y > 1.1;
        const r = wall ? 4.2 : 3.4;
        this.m.compose(this.v.set(f.x, 0.075, f.z + (wall ? 0.55 : 0)), this.q, this.s.set(r, 1, r));
        this.pools.setMatrixAt(pn, this.m);
        this.pools.setColorAt(pn++, this.tint.set(wall ? '#c08040' : '#c07030'));
      }
      this.pools.count = pn;
      this.pools.instanceMatrix.needsUpdate = true;
      if (this.pools.instanceColor) this.pools.instanceColor.needsUpdate = true;
      this.brackets.count = t;
      this.brackets.instanceMatrix.needsUpdate = true;
      for (const ch of this.chunks) ch.group.visible = ch.cells.some((c) => seen.has(c));
      this.stairs.visible = seen.has(run.map.exit.r * this.cols + run.map.exit.c);
      for (const c of this.chests.values()) c.root.visible = seen.has(c.cell);
    }
    if (cutKey !== this.cutKey) {
      this.cutKey = cutKey;
      let n = 0;
      let low = 0;
      for (const w of this.wallsAt) {
        let near = false;
        for (let dr = -1; dr <= 1 && !near; dr++) for (let dc = -1; dc <= 1 && !near; dc++) if (seen.has((w.r + dr) * this.cols + w.c + dc)) near = true;
        if (!near) continue;
        const cut = wallCut(w.c + 0.5, w.r + 0.5, avatar.x, avatar.z, g);
        const h = cut ? CRYPT_WALL_STUB : frontWall(run.map, w.c, w.r, g) ? CRYPT_WALL_FRONT : CRYPT_WALL_H + (cellHash(w.c, w.r, 4) % 3) * 0.04;
        this.m.compose(this.v.set(w.c + 0.5, 0, w.r + 0.5), this.q, this.s.set(1, h, 1));
        const mesh = lowWall(h) ? this.lowWalls : this.walls;
        const i = mesh === this.walls ? n++ : low++;
        mesh.setMatrixAt(i, this.m);
        mesh.setColorAt(i, this.tint.setScalar(0.85 + (cellHash(w.c, w.r, 6) % 4) * 0.05));
      }
      this.walls.count = n;
      this.lowWalls.count = low;
      for (const mesh of [this.walls, this.lowWalls]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  /** Per frame: flames flicker, the warm light pool follows the nearest seen fires, chest lids swing. */
  update(dtS: number, t: number, seen: ReadonlySet<number>, avatar: { x: number; z: number }): void {
    let n = 0;
    for (let i = 0; i < this.torches.length && n < 64; i++) {
      const c = this.torches[i]!;
      if (!seen.has((c.r + 1) * this.cols + c.c)) continue;
      const k = 0.85 + Math.sin(t * 11 + i * 1.7) * 0.1 + Math.sin(t * 23 + i) * 0.05;
      this.m.compose(this.v.set(c.c + 0.5, 1.29, c.r + 1.04), this.q, this.s.set(1, k, 1));
      this.flames.setMatrixAt(n++, this.m);
    }
    this.flames.count = n;
    this.flames.instanceMatrix.needsUpdate = true;
    const near = this.fires.filter((f) => seen.has(f.cell)).sort((a, b) => Math.hypot(a.x - avatar.x, a.z - avatar.z) - Math.hypot(b.x - avatar.x, b.z - avatar.z));
    this.lights.forEach((l, i) => {
      const f = near[i];
      if (!f || Math.hypot(f.x - avatar.x, f.z - avatar.z) > 12) {
        l.intensity = 0;
        return;
      }
      l.position.set(f.x, f.y + 0.2, f.z);
      l.intensity = 2.6 * (0.88 + Math.sin(t * 9 + i * 2) * 0.08 + Math.sin(t * 21 + i) * 0.04);
    });
    this.fill.position.set(avatar.x + this.g.x * 1.1, 1.5, avatar.z + this.g.z * 1.1);
    this.fill.intensity = 1.1;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    this.stairLight.intensity = this.stairs.visible ? 1.6 + pulse * 0.8 : 0;
    if (this.stairBeam) this.stairBeam.opacity = 0.32 + pulse * 0.14;
    for (const c of this.chests.values()) {
      if (c.open > 0 && c.open < 1) c.open = Math.min(1, c.open + dtS * 4);
      c.lid.rotation.x = -c.open * 1.9 * (1 - Math.sin(c.open * Math.PI) * 0.08);
    }
  }
}
