// THE GAP of a varied crypt floor (26 Dec; DungeonMap.pits): you look down into it. The rules know it as wall, so nobody walks or falls in.
// One mesh for its stone sides (dark at the foot, no lights needed), one for what lies at the bottom. Draws only.
import * as THREE from 'three';
import type { DungeonMap, MoodSceneData } from '@pixel-hotel/shared';
import { fadeToFog, type FadeUniforms } from './cryptGround3d.ts';
import { pitCells, SIDES } from './cryptLayout.ts';

type Bottom = NonNullable<MoodSceneData['pit']>;
/** How deep it looks, and the colour of the bottom (null = the floor's fog, darker). Water stands higher. */
const LOOKS: Readonly<Record<Bottom, { y: number; color: string | null; foot: number }>> = {
  dark: { y: -3, color: null, foot: 0.05 },
  water: { y: -0.75, color: '#1f5a66', foot: 0.35 },
  ember: { y: -2.2, color: '#a8321c', foot: 0.3 },
  glow: { y: -2.4, color: null, foot: 0.12 },
};

export class CryptPit3d {
  private readonly sides: THREE.Mesh;
  private readonly bottom: THREE.Mesh;
  private readonly floorMat = new THREE.MeshBasicMaterial();

  constructor(parent: THREE.Object3D, face: THREE.Texture, fade: FadeUniforms) {
    const mat = new THREE.MeshBasicMaterial({ map: face, vertexColors: true });
    fadeToFog(mat, fade);
    fadeToFog(this.floorMat, fade);
    this.sides = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.bottom = new THREE.Mesh(new THREE.BufferGeometry(), this.floorMat);
    for (const m of [this.sides, this.bottom]) {
      m.frustumCulled = false;
      m.visible = false;
      parent.add(m);
    }
  }

  setFloor(m: DungeonMap, kind: Bottom, fog: string): void {
    const pits = pitCells(m);
    this.sides.visible = this.bottom.visible = pits.size > 0;
    if (pits.size === 0) return;
    const { y, color, foot } = LOOKS[kind];
    const pos: number[] = [], uv: number[] = [], col: number[] = [], low: number[] = [];
    for (const k of pits) {
      const c = k % m.cols;
      const r = (k - c) / m.cols;
      for (const [x, z] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) low.push(c + x, y, r + z);
      for (const [dc, dr] of SIDES) {
        if (pits.has((r + dr) * m.cols + c + dc)) continue;
        // The face on this side of the cell, looking into the gap: from its left to its right end.
        const [x0, z0, x1, z1] = dr < 0 ? [c, r, c + 1, r] : dr > 0 ? [c + 1, r + 1, c, r + 1] : dc < 0 ? [c, r + 1, c, r] : [c + 1, r, c + 1, r + 1];
        for (const [e, h] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) {
          pos.push(e ? x1 : x0, h ? y : -0.01, e ? z1 : z0);
          uv.push((e ? x1 + z1 : x0 + z0) % 64, h ? y : 0);
          const s = h ? foot : 0.95;
          col.push(s, s, s);
        }
      }
    }
    const set = (mesh: THREE.Mesh, attrs: Record<string, [number[], number]>): void => {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry();
      for (const [name, [data, n]] of Object.entries(attrs)) mesh.geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
    };
    set(this.sides, { position: [pos, 3], uv: [uv, 2], color: [col, 3] });
    set(this.bottom, { position: [low, 3] });
    this.floorMat.color.set(color ?? fog);
    if (!color) this.floorMat.color.multiplyScalar(0.45);
  }
}
