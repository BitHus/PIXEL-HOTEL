// Dev only: draws one mine node in three.js from the flat angles of the reference sheet (used by rockSheet.mjs through the dev server).
import * as THREE from 'three';
import type { MineBlockId } from '@pixel-hotel/shared';
import { nodeGeometry } from '../../client/src/three/mine/caveNodes.ts';
import { mineBandAt } from '../../client/src/three/mine/mineBand.ts';
import type { NodeState } from '../../client/src/three/mine/mineRocks.ts';

let gl: THREE.WebGLRenderer | null = null;
/** `turn` in degrees (0 = the front), `tilt` = how far the camera looks down; the sheet's 150 px are `w * 0.8` pixels here. */
export function shoot(o: { kind: MineBlockId; state: NodeState; turn: number; tilt: number; w: number; h: number; depth?: number; bg?: string; measure?: boolean }): { url: string; tris: number; size: number[] } {
  gl ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(o.w, o.h, false);
  gl.setClearColor(o.bg ?? 0, o.bg ? 1 : 0);
  const g = nodeGeometry(o.kind, mineBandAt(o.depth ?? 1), o.state);
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 }));
  mesh.rotation.y = (o.turn * Math.PI) / 180;
  scene.add(mesh);
  const half = 0.625;
  const cam = new THREE.OrthographicCamera(-half, half, (o.h / o.w) * half * 2 - 0.04, -0.04, 0.1, 40);
  const t = (o.tilt * Math.PI) / 180;
  cam.position.set(0, Math.sin(t) * 15, Math.cos(t) * 15);
  cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight('#ffffff', '#c0b2ae', 2.4));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(-6, 14, 12);
  scene.add(sun);
  gl.render(scene, cam);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  return { url: gl.domElement.toDataURL('image/png'), tris: g.attributes.position!.count / 3, size: [b.max.x - b.min.x, b.max.y, b.max.z - b.min.z].map((v) => Math.round(v * 150)) };
}
