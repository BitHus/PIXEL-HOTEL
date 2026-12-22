// D4 M2 FINDS IN THE ROCK, 3D side (look only; the rules are shared/src/dungeon/rockFinds.ts): a small marker on each seen node that hides
// something, so the player can tell it before the first swing: a GEODE grows violet shards out of its top (they glow brighter with every
// timed tap), a GAS rock shows a few faint green flecks, a FOSSIL a cream bone curl, a BURIED CRATE a plank corner with dark bands. A
// D12 M4 cracked vault wall shows dark cracks and a warm glint. A broken gas pocket puffs a green cloud that swells over the hiss (GAS_TELL_MS) and fades. Shared geometries and materials, nothing per hit.
import * as THREE from 'three';
import { GAS_RADIUS_PX, GAS_TELL_MS, DUNGEON_BLOCK, type DungeonRun, type RockFind } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { capGeometry } from './caveDress3d.ts';

const shard = new THREE.ConeGeometry(0.07, 0.3, 5);
const fleck = new THREE.BoxGeometry(0.08, 0.08, 0.08);
const curl = new THREE.TorusGeometry(0.13, 0.035, 5, 10, Math.PI * 1.5);
const plank = new THREE.BoxGeometry(0.42, 0.22, 0.32);
const band = new THREE.BoxGeometry(0.44, 0.04, 0.34);
const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
const crack = new THREE.BoxGeometry(0.16, 0.04, 0.04);

const geodeMat = new THREE.MeshStandardMaterial({ color: hex('orchid'), emissive: hex('plum'), emissiveIntensity: 0.6, roughness: 0.3 });
const gasMat = new THREE.MeshBasicMaterial({ color: hex('lime'), transparent: true, opacity: 0.8 });
const fossilMat = new THREE.MeshStandardMaterial({ color: hex('cream'), roughness: 0.9 });
const crateMat = new THREE.MeshStandardMaterial({ color: hex('oak'), roughness: 0.85 });
const bandMat = new THREE.MeshStandardMaterial({ color: hex('outline'), roughness: 0.7 });
const crackMat = new THREE.MeshBasicMaterial({ color: hex('outline') });
const vaultGlowMat = new THREE.MeshBasicMaterial({ color: hex('butter'), transparent: true, opacity: 0.8 });

interface Cloud {
  mesh: THREE.Mesh;
  age: number;
}

/** M4: the stalks and the caps of a mushroom you can pick (the caps shine: they are not the dressing's). */
const capStalkMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
const capTopMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, emissive: hex('orange'), emissiveIntensity: 0.35 });
const glowTopMat = new THREE.MeshBasicMaterial({ vertexColors: true });

function marker(find: RockFind, cell: number): THREE.Group {
  const g = new THREE.Group();
  const spin = ((cell * 2654435761) >>> 0) / 4294967296;
  g.rotation.y = spin * Math.PI * 2;
  if (find.kind === 'cap') {
    const geo = capGeometry(find.cap ?? 'brown_cap');
    g.add(new THREE.Mesh(geo.stalks, capStalkMat), new THREE.Mesh(geo.caps, find.cap === 'glowcap' ? glowTopMat : capTopMat));
  } else if (find.kind === 'geode') {
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(shard, geodeMat);
      const a = (i / 5) * Math.PI * 2;
      m.position.set(Math.sin(a) * 0.14, 0.06, Math.cos(a) * 0.14);
      m.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      g.add(m);
    }
  } else if (find.kind === 'gas') {
    // Green bubbles seeping out of the rock's top (the camera looks down on it).
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(fleck, gasMat);
      const a = (i / 4) * Math.PI * 2 + spin;
      m.position.set(Math.sin(a) * 0.14, 0.01 + (i % 2) * 0.05, Math.cos(a) * 0.14);
      m.scale.setScalar(1 + (i % 2) * 0.5);
      g.add(m);
    }
  } else if (find.kind === 'fossil') {
    // A bone curl pressed into the rock's top.
    const m = new THREE.Mesh(curl, fossilMat);
    m.position.set(0, 0.01, 0);
    m.rotation.x = -Math.PI / 2;
    g.add(m);
  } else if (find.kind === 'vault') {
    // D12 M4: a cracked wall: dark zigzag cracks over the rock's top, a warm glint leaking through (something lies behind it).
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(crack, crackMat);
      m.position.set(-0.15 + i * 0.1, 0.01, (i % 2 ? 0.05 : -0.05));
      m.rotation.y = i % 2 ? 0.7 : -0.7;
      g.add(m);
    }
    // T15C (15 Dec): three bigger glints along the crack (one small fleck was lost on the dark rock at phone size).
    for (const [x, z, s] of [[-0.1, -0.04, 1.5], [0.02, 0.03, 1.9], [0.13, -0.02, 1.4]] as const) {
      const glint = new THREE.Mesh(fleck, vaultGlowMat);
      glint.position.set(x, 0.04, z);
      glint.scale.setScalar(s);
      g.add(glint);
    }
  } else {
    const box = new THREE.Mesh(plank, crateMat);
    box.position.set(0.05, -0.04, 0.05);
    box.rotation.set(0.25, 0.4, 0.15);
    const b = new THREE.Mesh(band, bandMat);
    b.position.copy(box.position);
    b.rotation.copy(box.rotation);
    g.add(box, b);
  }
  return g;
}

export class MineFinds3d {
  private readonly group = new THREE.Group();
  private readonly marks = new Map<number, { g: THREE.Group; kind: RockFind['kind'] }>();
  private readonly clouds: Cloud[] = [];
  private readonly cloudMat = new THREE.MeshBasicMaterial({ color: hex('lime'), transparent: true, opacity: 0.35, depthWrite: false });
  private glow = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  /** A new depth: every marker and cloud goes. */
  clear(): void {
    for (const m of this.marks.values()) this.group.remove(m.g);
    this.marks.clear();
    for (const c of this.clouds) this.group.remove(c.mesh);
    this.clouds.length = 0;
  }

  /** Markers on the SEEN nodes that still hide a find; `top` = the node's top height (world units). */
  refresh(run: DungeonRun, seen: ReadonlySet<number>, top: (cell: number) => number): void {
    const finds = run.dig?.finds ?? {};
    const cols = run.map.cols;
    for (const [cell, m] of this.marks) {
      if (!finds[cell] || !run.dig?.kinds[cell]) {
        this.group.remove(m.g);
        this.marks.delete(cell);
      }
    }
    for (const key of Object.keys(finds)) {
      const cell = Number(key);
      if (this.marks.has(cell) || !seen.has(cell) || !run.dig?.kinds[cell]) continue;
      const g = marker(finds[cell]!, cell);
      g.position.set((cell % cols) + 0.5, finds[cell]!.kind === 'cap' ? 0 : top(cell), Math.floor(cell / cols) + 0.5);
      this.group.add(g);
      this.marks.set(cell, { g, kind: finds[cell]!.kind });
    }
  }

  /** A timed tap on a geode: its shards flash. */
  geodeTap(): void {
    this.glow = 1;
  }

  /** A broken gas pocket: a green cloud swells over the hiss to the hurt radius, then fades. */
  gas(cell: number, cols: number): void {
    const mesh = new THREE.Mesh(cloudGeo, this.cloudMat);
    mesh.position.set((cell % cols) + 0.5, 0.35, Math.floor(cell / cols) + 0.5);
    mesh.scale.setScalar(0.2);
    this.group.add(mesh);
    this.clouds.push({ mesh, age: 0 });
  }

  update(dt: number, t: number, reduced: boolean): void {
    this.glow = Math.max(0, this.glow - dt * 2);
    geodeMat.emissiveIntensity = 0.5 + (reduced ? 0 : Math.sin(t * 3) * 0.15) + this.glow * 1.5;
    gasMat.opacity = 0.55 + (reduced ? 0 : Math.sin(t * 2.3) * 0.25);
    vaultGlowMat.opacity = 0.6 + (reduced ? 0 : Math.sin(t * 1.7) * 0.3);
    const tell = GAS_TELL_MS / 1000;
    const radius = GAS_RADIUS_PX / DUNGEON_BLOCK;
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]!;
      c.age += dt;
      const k = Math.min(1, c.age / tell);
      c.mesh.scale.set(radius * (0.3 + 0.7 * k), 0.5 + 0.4 * k, radius * (0.3 + 0.7 * k));
      // Swells over the hiss, then fades in half a second.
      const fade = c.age <= tell ? 1 : Math.max(0, 1 - (c.age - tell) / 0.5);
      c.mesh.visible = fade > 0;
      if (fade <= 0) {
        this.group.remove(c.mesh);
        this.clouds.splice(i, 1);
      }
    }
    this.cloudMat.opacity = 0.35 * (this.clouds.length > 0 ? Math.max(...this.clouds.map((c) => (c.age <= tell ? 1 : Math.max(0, 1 - (c.age - tell) / 0.5)))) : 1);
  }
}
