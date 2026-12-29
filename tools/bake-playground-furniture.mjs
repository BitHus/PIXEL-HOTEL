// node tools/bake-playground-furniture.mjs <codex-wachtrij>
// Bake only the reviewed rest poses. Keep the furniture cache synchronous and
// share the room's existing material batching, including on first placement.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Box3, Color, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const sources = {
  trophy_barrel_bronze: 'trophy_barrel-brons',
  trophy_barrel_silver: 'trophy_barrel-zilver',
  trophy_barrel_gold: 'trophy_barrel',
  greedy_guts: 'greedy_guts',
  minecart_bench: 'minecart_bench',
  pit_prop_shelf: 'pit_prop_shelf',
  ore_cart: 'ore_cart',
  ore_sampler: 'ore_sampler',
  coal_scuttle: 'coal_scuttle',
  winch: 'winch',
  shard_obelisk: 'shard_obelisk',
  crop_crates: 'atelier/tavern-motion/crop_crates',
  fish_tank: 'fish_tank',
  pearl_chandelier: 'pearl_chandelier',
};
const result = {};
const loader = new GLTFLoader();
for (const [id, source] of Object.entries(sources)) {
  const path = source.includes('/') ? source : 'bladen3d/meubel-' + source;
  const input = readFileSync(join(process.argv[2], path + '.glb'));
  const { scene } = await loader.parseAsync(input.buffer.slice(input.byteOffset, input.byteOffset + input.length), '');
  if (id === 'greedy_guts') scene.rotation.y = Math.PI / 2;
  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene, true);
  const size = bounds.getSize(new Vector3());
  const width = ['greedy_guts', 'minecart_bench', 'pit_prop_shelf', 'ore_cart', 'ore_sampler'].includes(id) ? 2 : 1;
  const scale = Math.min(id === 'ore_cart' ? 1.28 : 1.32, width / size.x, 1 / size.z);
  const origin = bounds.getCenter(new Vector3());
  origin.y = bounds.min.y;
  if (id === 'pearl_chandelier') {
    // The brass mounting plate sits flush against the same plane as the other wall lamps.
    origin.z = bounds.min.z + .06 / scale;
    origin.y -= .69 / scale;
  }
  if (id === 'ore_sampler') {
    origin.z = bounds.min.z + .06 / scale;
    origin.y -= .28 / scale;
  }
  const parts = [];
  let triangles = 0;
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const { position, normal, color } = geo.attributes;
    const bytes = Buffer.alloc(position.count * 12);
    for (let i = 0; i < position.count; i++) {
      const point = new Vector3().fromBufferAttribute(position, i).sub(origin).multiplyScalar(scale);
      // Extend the shelf legs so objects placed on the boards touch the wood.
      if (id === 'pit_prop_shelf' && point.y > .001) point.y += 44 / 32 - size.y * scale * 1.1865 / 1.265;
      // Separate the mug from the barrel rim. A flat wooden lid fills this space.
      // The top hoop ends at .8531. The mug base sits inside it at .841.
      if (id === 'trophy_barrel_gold' && (point.y > .854 || Math.abs(point.y - .841) < .001)) point.y += .045;
      // The top brackets lay in the plane of the wooden rim and flickered (coplanar.test.ts).
      if (id === 'ore_sampler' && mesh.material.name === 'Metal' && Math.abs(point.y - 1.2348) < .0001) point.y += .002;
      // The glass stood in the plane of the sand and flickered (coplanar.test.ts).
      if (id === 'fish_tank' && mesh.material.name === 'Glass') { point.x += Math.sign(point.x) * .006; point.z += Math.sign(point.z) * .002; }
      if (id === 'greedy_guts') point.y += .14;
      if (id === 'winch' && point.y > 0) point.y += .05;
      const n = new Vector3().fromBufferAttribute(normal, i);
      for (let a = 0; a < 3; a++) {
        bytes.writeInt16LE(Math.round(point.getComponent(a) * 10000), 12 * i + a * 2);
        bytes.writeInt8(Math.round(n.getComponent(a) * 127), 12 * i + 6 + a);
        bytes.writeUInt8(Math.round(Math.sqrt(color.getComponent(i, a)) * 255), 12 * i + 9 + a);
      }
    }
    // The source uses faceted gems for the five flames. Separate their faces so
    // the tips stay bright after dark without making the wax or pearls glow.
    const groups = new Map();
    for (let i = 0; i < geo.index.count; i += 3) {
      const a = geo.index.getX(i);
      // The two made-up fish of the drawing stay out: the fish of the fish book swim there (outdoors/fishShowTank3d.ts).
      if (id === 'fish_tank' && [0, 1, 2].every(k => {
        const at = geo.index.getX(i + k) * 12;
        return bytes.readInt16LE(at + 2) >= 2000 && ['255,118,64', '77,122,175', '31,24,39', '255,223,173'].includes([...bytes.subarray(at + 9, at + 12)].join());
      })) continue;
      let finish = mesh.material.name;
      if (id === 'pearl_chandelier') {
        const tint = new Color().fromBufferAttribute(color, a).getHexString();
        if (['b4ffff', '299ebd', 'ffab27'].includes(tint)) finish = 'Flame';
      }
      if (!groups.has(finish)) groups.set(finish, []);
      groups.get(finish).push(a, geo.index.getX(i + 1), geo.index.getX(i + 2));
    }
    for (const [finish, faces] of groups) {
      if (finish === 'Flame') {
        // The middle flame is a living one (fire() in playgroundFurniture.ts).
        const still = [];
        for (let i = 0; i < faces.length; i += 3) if (Math.abs(bytes.readInt16LE(faces[i] * 12)) > 500) still.push(...faces.slice(i, i + 3));
        const tips = Buffer.concat(still.map(i => bytes.subarray(i * 12, i * 12 + 12)));
        const indices = Uint16Array.from(still, (_, i) => i);
        parts.push({ finish, vertices: tips.toString('base64'), indices: Buffer.from(indices.buffer).toString('base64') });
        triangles += indices.length / 3;
        continue;
      }
      const indices = Uint16Array.from(faces);
      triangles += indices.length / 3;
      parts.push({ finish, vertices: bytes.toString('base64'), indices: Buffer.from(indices.buffer).toString('base64') });
    }
  });
  if (id === 'trophy_barrel_gold') triangles += 64;
  if (id === 'greedy_guts') triangles += 24;
  if (triangles > 2000) throw new Error(id + ' over budget');
  console.log(id, triangles, size.multiplyScalar(scale).toArray(), scale);
  result[id] = parts;
}
writeFileSync('client/src/assets/models/playground-furniture.json', JSON.stringify(result) + '\n');
