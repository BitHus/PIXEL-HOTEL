// The new animals: light files, feet on the floor in every pose, and a foot that stands does not slide.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BEAST_KINDS, type BeastPose, BeastRig } from './beastRig.ts';
import { beastBytes, readBeast } from './beastRig.testkit.ts';

const DT = 1 / 60;
function box(rig: BeastRig): THREE.Box3 {
  rig.root.updateMatrixWorld(true);
  const out = new THREE.Box3();
  const v = new THREE.Vector3();
  rig.root.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) for (let i = 0; i < o.geometry.getAttribute('position').count; i++) out.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
  });
  return out;
}
const POSES: Record<string, BeastPose> = {
  stand: {}, walk: { speed: 0.6 }, run: { speed: 2.4 }, sit: { sit: 1 }, lie: { lie: 1 }, crouch: { crouch: 1 }, stretch: { stretch: 1 }, look: { look: 0.95, nod: 0.3 }, paw: { paw: 1 },
};

describe.each(BEAST_KINDS)('%s', (kind) => {
  it('is light: one mesh, one material, at most 2500 triangles and 400 KB, no clips', () => {
    const b = beastBytes(kind);
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { meshes: { primitives: { indices: number }[] }[]; materials: unknown[]; accessors: { count: number }[]; animations?: unknown[] };
    expect([j.meshes.length, j.meshes[0]!.primitives.length, j.materials.length, j.animations?.length ?? 0]).toEqual([1, 1, 1, 0]);
    expect(j.accessors[j.meshes[0]!.primitives[0]!.indices]!.count / 3).toBeLessThanOrEqual(2500);
    expect(b.length).toBeLessThanOrEqual(400 * 1024);
  });

  it('keeps its feet on the floor and its shape whole in every pose', async () => {
    const src = await readBeast(kind);
    const rest = box(new BeastRig(src, kind)).getSize(new THREE.Vector3());
    const seen: Record<string, string> = {};
    for (const [name, p] of Object.entries(POSES)) {
      const rig = new BeastRig(src, kind);
      let [low, top, wide] = [Infinity, 0, 0];
      for (let i = 0; i < 90; i++) {
        rig.pose(p, DT, i * DT);
        if (i < 30 || i % 4) continue;
        const b = box(rig);
        low = Math.min(low, b.min.y);
        top = Math.max(top, b.max.y);
        wide = Math.max(wide, b.max.z - b.min.z);
      }
      seen[name] = `${low.toFixed(3)} ${top.toFixed(2)} ${wide.toFixed(2)}`;
      expect.soft(low, `${name}: through the floor`).toBeGreaterThan(-0.07 * rest.y);
      expect.soft(low, `${name}: floats`).toBeLessThan(0.06 * rest.y);
      expect.soft(top, `${name}: torn up`).toBeLessThan(rest.y * 1.35);
      expect.soft(wide, `${name}: torn long`).toBeLessThan(rest.z * 1.45);
    }
    console.info(kind, JSON.stringify(seen));
  });

  it('a foot on the floor stays on its spot while the body goes on', async () => {
    const rig = new BeastRig(await readBeast(kind), kind, 1.3);
    const speed = 0.9;
    let slid = 0;
    let steps = 0;
    const last = new Map<string, THREE.Vector3>();
    const lowest = new Map<string, number>();
    const at = (n: string): THREE.Vector3 => rig.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
    const feet = ['FL', 'FR', 'HL', 'HR'].map((l) => (rig.root.getObjectByName(`${l}4`) ? `${l}4` : `${l}3`));
    rig.pose({}, 0, 0);
    rig.root.updateMatrixWorld(true);
    for (const f of feet) lowest.set(f, at(f).y);
    for (let i = 0; i < 240; i++) {
      rig.root.position.z += speed * DT;
      rig.pose({ speed }, DT, i * DT);
      rig.root.updateMatrixWorld(true);
      for (const f of feet) {
        const p = at(f);
        const was = last.get(f);
        const down = (v: THREE.Vector3): boolean => v.y < lowest.get(f)! + 0.002;
        if (i > 30 && was && down(p) && down(was)) {
          slid = Math.max(slid, Math.abs(p.z - was.z));
          steps++;
        }
        last.set(f, p);
      }
    }
    expect(steps).toBeGreaterThan(100);
    expect(slid).toBeLessThan(speed * DT * 0.35);
  });
});
