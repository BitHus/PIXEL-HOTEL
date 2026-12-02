// DEV-ONLY: the WG2 tree rows of the model gallery (three-models.html?trees=1). Row 0 = BEFORE (the old round leafy tree of the
// farm / lakeside, outdoors/outdoorKit.ts), rows 1-5 = the new kinds: sapling, young, full, stump, then two InstancedMesh copies
// with treeVariation (the realm path: one geometry, the shared sway material, per-instance yaw / scale / tint).
import * as THREE from 'three';
import { mat } from '../kit.ts';
import { leafyTree } from '../outdoors/outdoorKit.ts';
import { bx, modelStats } from './common.ts';
import { TREE_ART_KINDS, TREE_STAGES, TREE_SWAY, treeGeometry, treeMaterial, treeMatrix, treeMesh, treeVariation, type TreeFruit } from './trees.ts';

export const TREE_GALLERY_COLS = 6;
export const TREE_GALLERY_ROWS = 6;

type Tag = (text: string, at: THREE.Vector3) => void;

function pad(scene: THREE.Scene, cx: number, cz: number): void {
  const g = new THREE.Group();
  bx(g, 1, 0.5, 1, mat('walnut'), 0, -0.5, 0, 0.03);
  bx(g, 1.02, 0.12, 1.02, mat('green'), 0, -0.12, 0, 0.03);
  g.position.set(cx, 0, cz);
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.receiveShadow = true; });
  scene.add(g);
}

/** Lays the tree rows out on SLOT-wide cells; returns the totals. */
export function treeGallery(scene: THREE.Scene, slot: number, pick: string | undefined, tag: Tag): { tris: number; calls: number } {
  let tris = 0;
  let calls = 0;
  const at = (col: number, row: number): [number, number] => [col * slot + slot / 2, row * slot + slot / 2];
  const name = (col: number, row: number): string => (row === 0 ? `before:${col}` : `${TREE_ART_KINDS[row - 1]}:${col < 4 ? TREE_STAGES[col] : `inst${col}`}`);
  const add = (o: THREE.Object3D, col: number, row: number, label: string): void => {
    if (pick && pick !== name(col, row)) return;
    if (pick) col = row = 0;
    const [cx, cz] = at(col, row);
    if (o instanceof THREE.InstancedMesh) { const mx = new THREE.Matrix4(); o.getMatrixAt(0, mx); mx.setPosition(cx, 0, cz); o.setMatrixAt(0, mx); }
    pad(scene, cx, cz);
    if (!(o instanceof THREE.InstancedMesh)) o.position.set(cx, 0, cz);
    o.traverse((m) => { if (m instanceof THREE.Mesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(o);
    const s = modelStats(o);
    tris += s.tris;
    calls += s.calls;
    tag(`${label}<small>${s.tris} tris / ${s.calls} calls</small>`, new THREE.Vector3(cx, 0, cz + 1.4));
  };
  [0, 1, 2].forEach((tone, i) => add(leafyTree(1, tone), i, 0, `BEFORE leafyTree ${tone}`));
  TREE_ART_KINDS.forEach((kind, k) => {
    const row = k + 1;
    TREE_STAGES.forEach((stage, i) => add(treeMesh(kind, stage), i, row, `${kind} ${stage}`));
    [4, 5].forEach((col, j) => {
      const fruit: TreeFruit | undefined = kind === 'fruit' ? (j ? 'plum' : 'pear') : undefined;
      const im = new THREE.InstancedMesh(treeGeometry(kind, 'full', fruit), treeMaterial(), 1);
      const v = treeVariation(col * 7 + k, j * 13 + 2);
      const [cx, cz] = at(col, row);
      im.setMatrixAt(0, treeMatrix(cx, 0, cz, v));
      im.setColorAt(0, v.tint);
      add(im, col, row, `${kind} ${fruit ?? 'full'} inst x${v.scale.toFixed(2)}`);
    });
  });
  return { tris, calls };
}

/** Sway time for the tree material (reduced motion: amp 0). */
export function tickTreeGallery(t: number): void {
  TREE_SWAY.time.value = t;
}
