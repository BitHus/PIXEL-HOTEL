// RT2 TODAY'S CRYPT: the crypt shard decor ladder (shared/data/recipes.json rows with `crypt_shard` inputs; shared dungeon/dailyRun.ts
// shardDecorLadder): a Shard lantern (3), a Shard reliquary (7) and a Shard obelisk (14). Chunky crypt pieces in the language of
// models/chunky4.ts (fat rounded slate and bone parts, light from the top-left, no black) with a glowing cyan crypt shard as the star.
// Footprints and heights match shared/data/furniture.json (all 32 x 32 px; 40, 36 and 64 px high).
import * as THREE from 'three';
import { glow, iron, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { dot } from './chunky2.ts';
import { skullGeo, skullMat } from './skull.ts';

/** A crypt shard: a tall glowing eight-sided crystal (stretch = height / width). */
function shard(g: THREE.Group, r: number, x: number, y: number, z: number, stretch = 1.7, tilt = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), glow('cyan', 1.4));
  mesh.scale.set(1, stretch, 1);
  mesh.position.set(x, y, z);
  mesh.rotation.set(0, Math.PI / 4, tilt);
  g.add(mesh);
  return mesh;
}

// ---- SHARD LANTERN (3 shards): a slate foot, four bone posts, a plum cap, the shard floating inside ----
function shardLantern(g: THREE.Group): void {
  rb(g, 0.6, 0.14, 0.6, 'slate', 0, 0, 0, 0.06);
  rb(g, 0.48, 0.06, 0.48, 'steel', 0, 0.14, 0, 0.03);
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]] as const) rod(g, [x, 0.2, z], [x, 0.92, z], 0.035, 'cream', 6);
  rb(g, 0.54, 0.08, 0.54, 'plum', 0, 0.92, 0, 0.03);
  rb(g, 0.3, 0.12, 0.3, 'steel', 0, 1.0, 0, 0.04);
  sph(g, 0.06, iron('steel'), 0, 1.17, 0);
  shard(g, 0.13, 0, 0.56, 0, 1.8);
}

// ---- SHARD RELIQUARY (7 shards): a slate casket with a bone lid rim and plum cloth, three shards standing in an open top ----
function shardReliquary(g: THREE.Group): void {
  rb(g, 0.84, 0.46, 0.7, 'slate', 0, 0, 0, 0.08);
  rb(g, 0.9, 0.08, 0.76, 'cream', 0, 0.46, 0, 0.03);
  rb(g, 0.7, 0.04, 0.56, 'plum', 0, 0.54, 0, 0.02);
  // Bone studs on the front and a small skull in the middle.
  for (const x of [-0.3, 0.3]) dot(g, 0.04, 'cream', x, 0.24, 0.36);
  // 27 Dec: the shared skull (models/skull.ts), half sunk in the wood.
  const skull = new THREE.Mesh(skullGeo('far', 0.09), skullMat);
  skull.position.set(0, 0.16, 0.33);
  g.add(skull);
  shard(g, 0.12, 0, 0.78, 0, 1.9);
  shard(g, 0.08, -0.2, 0.68, 0.05, 1.7, 0.25);
  shard(g, 0.08, 0.2, 0.68, -0.05, 1.7, -0.25);
}

// ---- SHARD OBELISK (14 shards): a stepped slate plinth, a tall tapering silver-grey needle, a big shard on top held by bone claws ----
function shardObelisk(g: THREE.Group): void {
  rb(g, 0.84, 0.16, 0.84, 'slate', 0, 0, 0, 0.06);
  rb(g, 0.66, 0.12, 0.66, 'steel', 0, 0.16, 0, 0.05);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 1.2, 4), iron('silver'));
  needle.rotation.y = Math.PI / 4;
  needle.position.set(0, 0.28 + 0.6, 0);
  g.add(needle);
  // Thin glowing rune lines on the front face.
  for (const y of [0.6, 0.85, 1.1]) rb(g, 0.12, 0.03, 0.02, glow('cyan', 1.2), 0, y, 0.17 - (y - 0.6) * 0.06, 0.01);
  for (const s of [-1, 1]) rod(g, [s * 0.12, 1.46, 0], [s * 0.2, 1.62, 0], 0.03, 'cream', 6);
  shard(g, 0.17, 0, 1.72, 0, 1.8);
}

export const SHARD_DECOR_MODELS: Record<string, Build> = {
  shard_lantern: shardLantern,
  shard_reliquary: shardReliquary,
  shard_obelisk: shardObelisk,
};
