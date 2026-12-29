// D17 CRYPT 3 in 3D (rules: shared/src/dungeon/bossPhases.ts; this file only draws): the Bone King's phase moves on the floor and his
// armour falling off. SLAM = a red ring round the spot he stands on with a fill that grows to the edge as the wind-up runs; BONE RAIN =
// the same for each marked circle (one instanced draw call for the rings, one for the fills). A phase change hides the fallen armour
// joints on his model (mobs/boneKing.ts armor_*) and drops a copy of each piece that tumbles to the floor and lies there for the floor
// (under reduced motion it is laid down at once). Cheap: at most 4 ring instances, 4 debris pieces.
import * as THREE from 'three';
import { BOSS_RAIN_RADIUS_PX, BOSS_SLAM_RADIUS_PX, DUNGEON_BLOCK, windupProgressOf, type DungeonRun } from '@pixel-hotel/shared';
import { armorJoint, debrisFall } from './crypt3Look.ts';

const U = DUNGEON_BLOCK;
const RINGS = 4;
/** READABLE BOSSES 23 Dec: over the floor slabs, and plain red: the old orange glow was lost on a floor lit by fire. */
const LIFT = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 } as const;

type Arena = DungeonRun['map']['rooms'][number];
interface Debris {
  obj: THREE.Object3D;
  arena?: Arena;
  y0: number;
  vx: number;
  vz: number;
  spin: THREE.Vector3;
  age: number;
  done: boolean;
}

const restBox = new THREE.Box3();
/** OPEN VISUALS 18 Dec: a settled piece lies ON the floor (its pivot is the joint, so a pivot at floor height left a pauldron half
 *  sunk through the tiles): lift or lower it so its lowest point sits just above the floor. */
function restOnFloor(o: THREE.Object3D, arena?: Arena): void {
  // Cloth loses its hanging shape on landing. Compress only the axis now pointing up.
  if (o.userData.cloth) o.scale[o.userData.lies === 'z' ? 'z' : 'y'] = 0.1;
  o.updateMatrixWorld(true);
  restBox.setFromObject(o);
  if (Number.isFinite(restBox.min.y)) o.position.y += DEBRIS_REST_Y - restBox.min.y;
  if (arena) {
    // Keep the entire fallen piece inside the arena, including the ends of the rags.
    o.position.x += THREE.MathUtils.clamp(0, arena.x - restBox.min.x, arena.x + arena.w - restBox.max.x);
    o.position.z += THREE.MathUtils.clamp(0, arena.y - restBox.min.z, arena.y + arena.h - restBox.max.z);
  }
}
/** 24 Dec: how a tumbled piece comes to lie: square to the floor, or (a hoop: userData.lies = its axis) flat, with what hangs on it flat too. */
function layDown(o: THREE.Object3D): void {
  const lies = o.userData.lies as 'y' | 'z' | undefined;
  const half = Math.PI / 2;
  if (!lies) {
    o.rotation.x = Math.round(o.rotation.x / half) * half;
    o.rotation.z = Math.round(o.rotation.z / half) * half;
    return;
  }
  o.rotation.set(lies === 'z' ? -half : 0, lies === 'z' ? 0 : o.rotation.y, 0);
  for (const c of o.children) if (!(c instanceof THREE.Mesh)) c.rotation.z = -half;
}
/** The floor height a fallen piece's lowest point rests at (world units; just over the floor tiles). */
const DEBRIS_REST_Y = 0.015;

/** 28 Dec: a piece of a skinned body (the Stone Watcher's rags and cloak) as it hangs right now: a plain mesh round its own middle, seen from his
 *  front, so it can tumble and lie down like the king's armour. It happens in the middle of the fight, so the bones' matrices are worked out once
 *  and the points and normals of the file go through them (three's getVertexPosition does four matrices a point). */
function bakeSkin(c: THREE.SkinnedMesh, yaw: number, out: THREE.Group): void {
  const { bones, boneInverses } = c.skeleton;
  const place = new THREE.Matrix4().makeRotationY(-yaw).multiply(c.matrixWorld).multiply(c.bindMatrixInverse);
  const turn = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(place, b.matrixWorld).multiply(boneInverses[i]!).multiply(c.bindMatrix).elements);
  const { position: p, normal: n, skinIndex, skinWeight } = c.geometry.attributes as Record<string, THREE.BufferAttribute>;
  const flat = new Float32Array(p!.count * 3);
  const face = new Float32Array(p!.count * 3);
  for (let i = 0, o = 0; i < p!.count; i++, o += 3) {
    const x = p!.getX(i), y = p!.getY(i), z = p!.getZ(i);
    const nx = n!.getX(i), ny = n!.getY(i), nz = n!.getZ(i);
    for (let k = 0; k < 4; k++) {
      const w = skinWeight!.getComponent(i, k);
      if (w === 0) continue;
      const m = turn[skinIndex!.getComponent(i, k)]!;
      flat[o]! += w * (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!);
      flat[o + 1]! += w * (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!);
      flat[o + 2]! += w * (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
      face[o]! += w * (m[0]! * nx + m[4]! * ny + m[8]! * nz);
      face[o + 1]! += w * (m[1]! * nx + m[5]! * ny + m[9]! * nz);
      face[o + 2]! += w * (m[2]! * nx + m[6]! * ny + m[10]! * nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(flat, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(face, 3));
  g.normalizeNormals();
  g.computeBoundingBox();
  const mid = g.boundingBox!.getCenter(new THREE.Vector3());
  g.setAttribute('color', c.geometry.getAttribute('color').clone());
  g.setIndex(c.geometry.index!.clone());
  g.translate(-mid.x, -mid.y, -mid.z);
  out.add(new THREE.Mesh(g, (c.material as THREE.Material).clone()));
  out.position.copy(mid.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw));
  out.rotation.set(0, yaw, 0);
}

export class Boss3d {
  private readonly group = new THREE.Group();
  private readonly rings: THREE.InstancedMesh;
  private readonly fills: THREE.InstancedMesh;
  private readonly debris: Debris[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(scene: THREE.Object3D) {
    const flat = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(flat(new THREE.RingGeometry(0.9, 1, 40)), new THREE.MeshBasicMaterial({ color: '#ff3d3d', transparent: true, opacity: 0.95, depthWrite: false, ...LIFT }), RINGS);
    this.fills = new THREE.InstancedMesh(flat(new THREE.CircleGeometry(1, 40)), new THREE.MeshBasicMaterial({ color: '#b80818', transparent: true, opacity: 0.6, depthWrite: false, ...LIFT }), RINGS);
    for (const im of [this.rings, this.fills]) {
      im.count = 0;
      im.frustumCulled = false;
      im.renderOrder = 1;
      this.group.add(im);
    }
    this.group.name = 'crypt-boss-fx'; // e2e: the rings and the fallen armour
    scene.add(this.group);
  }

  /** A new floor or the end of the run: no rings, the fallen armour goes. */
  clear(): void {
    this.rings.count = 0;
    this.fills.count = 0;
    for (const d of this.debris) {
      this.group.remove(d.obj);
      d.obj.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
    }
    this.debris.length = 0;
  }

  /** 'boss_phase': the pieces fall off his model (copies tumble down; the joints are hidden by update). */
  drop(model: THREE.Object3D | null, pieces: readonly string[], reduced: boolean, arena?: Arena): void {
    if (!model) return;
    model.updateWorldMatrix(true, true);
    pieces.forEach((piece, i) => {
      const joint = model.getObjectByName(armorJoint(piece));
      if (!joint) return;
      // The whole joint with what hangs on it (the cup on The Last Pour's hoop); own geometry and material: the king's die with him.
      const copy = new THREE.Group();
      const add = (from: THREE.Object3D, to: THREE.Object3D): void => {
        for (const c of from.children) {
          if (c.userData.layer === 'hull') continue;
          const own = c instanceof THREE.Mesh ? new THREE.Mesh(c.geometry.clone(), (c.material as THREE.Material).clone()) : new THREE.Group();
          own.position.copy(c.position);
          own.quaternion.copy(c.quaternion);
          to.add(own);
          add(c, own);
        }
      };
      const skin = joint.children.find((c) => c instanceof THREE.SkinnedMesh);
      if (!skin) add(joint, copy);
      copy.userData.lies = joint.userData.lies;
      copy.userData.cloth = skin?.name === 'cloak' || skin?.name === 'rags';
      if (skin) bakeSkin(skin, model.rotation.y, copy);
      else joint.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
      this.group.add(copy);
      const out = Math.atan2(copy.position.x - model.position.x, copy.position.z - model.position.z) + (i % 2 ? 0.5 : -0.5);
      // OPEN VISUALS 18 Dec: a piece thrown backwards landed behind him, hidden by his own body and cloak; they now always fall toward
      // the camera side (+z), still left or right by where they sat.
      const d: Debris = { obj: copy, y0: copy.position.y, vx: Math.sin(out) * 0.9, vz: Math.abs(Math.cos(out)) * 0.9 + 0.25, spin: new THREE.Vector3(3 + i, 2 - i, 4), age: 0, done: false };
      if (skin && arena) d.arena = arena;
      if (reduced) {
        copy.position.set(copy.position.x + d.vx * 0.4, 0.06, copy.position.z + d.vz * 0.4);
        copy.rotation.set(0, copy.rotation.y, 0);
        if (copy.userData.lies) layDown(copy);
        restOnFloor(copy, d.arena);
        d.done = true;
      }
      this.debris.push(d);
    });
  }

  update(dtS: number, run: DungeonRun | null, model: (id: number) => THREE.Object3D | null): void {
    let n = 0;
    for (const e of run?.enemies ?? []) {
      if (e.kind !== 'bone_king' || !e.boss) continue;
      // The pieces already off stay hidden on his model (also after a reload of the run).
      const root = model(e.id);
      if (root) for (const piece of e.boss.off) {
        const j = root.getObjectByName(armorJoint(piece));
        if (j) j.visible = false;
      }
      const b = e.boss;
      if (!b.move || b.move === 'melee' || b.move === 'sweep' || e.windupMs <= 0 || !run) continue;
      const k = windupProgressOf(run, e);
      const spots = b.move === 'slam' ? [b.at ?? e] : (b.spots ?? []);
      const rad = (b.move === 'slam' ? BOSS_SLAM_RADIUS_PX : BOSS_RAIN_RADIUS_PX) / U;
      for (const sp of spots) {
        if (n >= RINGS) break;
        this.v.set(sp.x / U, 0.03, sp.y / U);
        this.m.compose(this.v, this.q, this.s.set(rad, 1, rad));
        this.rings.setMatrixAt(n, this.m);
        const f = Math.max(0.05, k) * rad;
        this.m.compose(this.v.setY(0.025), this.q, this.s.set(f, 1, f));
        this.fills.setMatrixAt(n, this.m);
        n++;
      }
    }
    this.rings.count = n;
    this.fills.count = n;
    if (n > 0) {
      this.rings.instanceMatrix.needsUpdate = true;
      this.fills.instanceMatrix.needsUpdate = true;
    }
    for (const d of this.debris) {
      if (d.done) continue;
      d.age += dtS;
      const f = debrisFall(d.age, d.y0);
      d.obj.position.x += d.vx * dtS;
      d.obj.position.z += d.vz * dtS;
      d.obj.position.y = f.y;
      d.obj.rotation.x += d.spin.x * dtS;
      d.obj.rotation.y += d.spin.y * dtS;
      d.obj.rotation.z += d.spin.z * dtS;
      if (f.done) {
        d.done = true;
        // It settles flat-ish on the floor.
        layDown(d.obj);
        restOnFloor(d.obj, d.arena);
      }
    }
  }
}
