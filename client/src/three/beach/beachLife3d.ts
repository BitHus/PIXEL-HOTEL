// South Beach life (look only): a rowboat moored at the long pier, a sail crossing far out, gulls that pace the sand and fly off when you
// come close, crabs on the wet sand, smoke from the smoke hut and the fire bowl. No rules, rewards or buttons; nothing here can be tapped.
// The animals are rounded skins (animals/), one draw call per kind; under reduced motion the caller skips update() and everything stands still.
import * as THREE from 'three';
import { AnimalHerd } from '../animals/animalHerd.ts';
import { animalGeometry, type AnimalKind } from '../animals/animals3d.ts';
import { box, cyl } from '../kit.ts';
import { softMat } from '../models/softBake.ts';
import { bake, bakedGlow, bakedPlain, freeTemplate } from '../square/squareBake.ts';

export function baked(parent: THREE.Object3D, build: (g: THREE.Group) => void): THREE.Group {
  const template = new THREE.Group();
  build(template);
  const out = new THREE.Group();
  const b = bake(template);
  freeTemplate(template);
  if (b.solid) {
    const m = new THREE.Mesh(b.solid, bakedPlain);
    m.castShadow = true;
    out.add(m);
  }
  if (b.glow) out.add(new THREE.Mesh(b.glow, bakedGlow));
  parent.add(out);
  return out;
}

const GULL_HOMES = [[12.6, 29.4], [25, 19], [36, 16.8], [50, 17.6], [66.5, 18.6], [72.2, 23]] as const;
const SCARE = 2.1;
const CRABS = [[28.5, 21.6], [56, 21.4], [64.2, 23.2]] as const;
/** Where smoke rises: the smoke hut's chimney and the fire bowl. */
const SMOKE = [[36.3, 3.2, 7.1], [39.5, 0.5, 18.5]] as const;

/** An animal of animals/animals3d.ts as a still part (baked with the things round it), its front to +x like the beach's other models. */
export function stillAnimal(g: THREE.Group, kind: AnimalKind, scale = 1): void {
  const m = new THREE.Mesh(animalGeometry(kind).clone(), softMat());
  m.rotation.y = Math.PI / 2;
  m.scale.setScalar(scale);
  g.add(m);
}

interface Gull { x: number; y: number; z: number; yaw: number; home: readonly [number, number]; phase: number; flying: number; away: boolean }

export function createBeachLife(root: THREE.Group, snow: boolean) {
  const group = new THREE.Group();
  group.name = 'Beach life';
  root.add(group);

  // A small rowboat tied up beside the pier head.
  const boat = baked(group, (g) => {
    box(g, 1.7, 0.3, 0.7, 'oak', 0, 0, 0, 0);
    box(g, 1.5, 0.06, 0.52, 'walnut', 0, 0.26, 0, 0);
    box(g, 1.76, 0.07, 0.76, snow ? 'white' : 'rust', 0, 0.27, 0, 0);
    box(g, 0.42, 0.24, 0.5, 'oak', 0.95, 0.02, 0, 0).rotation.y = 0.78;
    box(g, 0.16, 0.05, 0.56, 'tan', -0.15, 0.3, 0, 0);
    box(g, 1.4, 0.04, 0.07, 'walnut', 0.1, 0.34, 0.22, 0).rotation.y = 0.12;
  });
  boat.position.set(17.3, -0.35, 39.6);
  boat.rotation.y = 0.12;

  // A little sail far out on the water, drifting across.
  const sail = baked(group, (g) => {
    box(g, 1.3, 0.28, 0.46, 'walnut', 0, 0, 0, 0);
    box(g, 1.36, 0.06, 0.5, 'cream', 0, 0.26, 0, 0);
    cyl(g, 0.03, 0.03, 1.9, 'oak', 0.05, 0.25, 0, 5);
    const s = cyl(g, 0, 0.62, 1.5, 'white', 0.4, 0.55, 0, 3);
    s.scale.z = 0.08;
    box(g, 0.32, 0.12, 0.02, 'red', 0.12, 2.0, 0, 0);
  });
  sail.position.set(40, -0.35, 52);

  // Gulls and crabs: one rounded skin per kind (animals/animalHerd.ts).
  const herd = new AnimalHerd(group, GULL_HOMES.length + CRABS.length, 'beach-animals', 3_000, true);
  const gulls: Gull[] = GULL_HOMES.map((home, i) => ({ x: home[0], y: 0, z: home[1], yaw: 0, home, phase: i * 2.1, flying: 0, away: false }));
  // Before the first update (and for good under reduced motion) they stand still at home.
  herd.begin();
  for (const g of gulls) herd.put('gull', g.x, 0, g.z, g.phase);
  for (const [x, z] of CRABS) herd.put('crab', x, 0, z, 0);
  herd.end();

  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 1), new THREE.MeshStandardMaterial({ color: 0xc0cbdc, roughness: 1, transparent: true, opacity: 0.32, depthWrite: false }), SMOKE.length * 3);
  puffs.frustumCulled = false;
  group.add(puffs);
  const m4 = new THREE.Matrix4();
  // Smoke that stands still when nothing may move.
  SMOKE.forEach(([x, y, z], i) => [0, 1, 2].forEach((k) => puffs.setMatrixAt(i * 3 + k, m4.makeScale(1 + k * 0.3, 1 + k * 0.3, 1 + k * 0.3).setPosition(x + k * 0.14, y + 0.3 + k * 0.5, z))));

  let last = 0;
  return {
    update(t: number, px: number, pz: number) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      boat.position.y = -0.35 + Math.sin(t * 1.3) * 0.04;
      boat.rotation.z = Math.sin(t * 1.1 + 0.6) * 0.05;
      boat.rotation.x = Math.sin(t * 0.8) * 0.03;
      sail.position.x = ((t * 0.35 + 60) % 140) - 20;
      sail.position.y = -0.35 + Math.sin(t * 0.9) * 0.05;
      sail.rotation.z = Math.sin(t * 0.7) * 0.04;
      herd.begin();
      // Crabs: short sideways dashes with pauses, snipping now and then.
      CRABS.forEach(([cx, cz], i) => {
        const c = t * 0.45 + i * 0.37;
        const run = (c % 1) < 0.45;
        herd.put('crab', cx + 1.1 * Math.sin((Math.floor(c) + Math.min(1, (c % 1) * 2.2)) * 1.7), run ? Math.abs(Math.sin(t * 30)) * 0.012 : 0, cz, 0, { step: run ? Math.sin(t * 34) * 0.7 : 0, tail: Math.abs(Math.sin(t * 2.6 + i)) * 0.35 });
      });
      SMOKE.forEach(([x, y, z], i) => [0, 1, 2].forEach((k) => {
        const age = (t * 0.3 + k / 3) % 1;
        const size = (0.5 + age * 1.6) * Math.min(1, (1 - age) * 3);
        puffs.setMatrixAt(i * 3 + k, m4.makeScale(size, size, size).setPosition(x + age * 0.5 + Math.sin(t + k) * 0.08, y + age * 2, z - age * 0.2));
      }));
      puffs.instanceMatrix.needsUpdate = true;
      for (const g of gulls) {
        const far = Math.hypot(px - g.home[0], pz - g.home[1]);
        if (!g.away && far > 15) continue;
        if (!g.away && Math.hypot(px - g.x, pz - g.z) < SCARE) g.away = true;
        if (g.away) {
          g.flying += dt;
          const dx = g.x - px, dz = g.z - pz;
          const len = Math.hypot(dx, dz) || 1;
          g.x += (dx / len * 2.2 + 0.4) * dt;
          g.z += (dz / len * 1.2 + 1.6) * dt;
          g.y = Math.min(7, g.y + 1.6 * dt);
          g.yaw = Math.atan2(dx / len + 0.2, dz / len + 0.7);
          if (g.flying < 5) herd.put('gull', g.x, g.y, g.z, g.yaw, { flap: 0.15 + Math.sin(t * 16 + g.phase) * 0.6, tail: 1 });
          // Lands back home only while you are well away.
          if (g.flying > 9 && far > SCARE + 3) Object.assign(g, { away: false, flying: 0, x: g.home[0], y: 0, z: g.home[1] });
        } else {
          const a = t * 0.25 + g.phase;
          g.x = g.home[0] + Math.sin(a) * 0.5;
          g.z = g.home[1] + Math.sin(a * 2) * 0.22;
          g.yaw = Math.atan2(Math.cos(a) * 0.5, Math.cos(a * 2) * 0.44);
          const peck = Math.max(0, Math.sin(t * 2.3 + g.phase)) ** 6;
          herd.put('gull', g.x, 0, g.z, g.yaw, { head: peck * 0.9, step: peck > 0.2 ? 0 : Math.sin(t * 7 + g.phase) * 0.35 }, 1, peck * 0.35);
        }
      }
      herd.end();
    },
    dispose() {
      herd.dispose();
      puffs.dispose();
      puffs.geometry.dispose();
      (puffs.material as THREE.Material).dispose();
    },
  };
}
