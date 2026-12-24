// South Beach life (look only): a rowboat moored at the long pier, a sail crossing far out, gulls that pace the sand and fly off when you
// come close, crabs on the wet sand, smoke from the smoke hut and the fire bowl. No rules, rewards or buttons; nothing here can be tapped.
// Each creature is one or a few baked meshes; under reduced motion the caller skips update() and everything stands still.
import * as THREE from 'three';
import { ball, box, cyl, mat } from '../kit.ts';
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

export function crabModel(g: THREE.Group): void {
  const b = ball(g, 0.1, 'red', 0, 0.07, 0, 1);
  b.scale.set(1.35, 0.55, 1);
  for (const side of [-1, 1]) {
    box(g, 0.07, 0.05, 0.06, 'red', side * 0.15, 0.06, 0.09, 0);
    box(g, 0.05, 0.04, 0.05, 'crimson', side * 0.17, 0.08, 0.14, 0);
    for (const k of [-1, 0, 1]) box(g, 0.1, 0.015, 0.015, 'crimson', side * 0.14, 0.03, k * 0.05, 0).rotation.z = side * -0.5;
    box(g, 0.015, 0.05, 0.015, 'ink', side * 0.04, 0.12, 0.07, 0);
  }
}

interface Gull { root: THREE.Group; body: THREE.Group; wings: THREE.Group[]; home: readonly [number, number]; phase: number; flying: number; away: boolean }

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

  // Gulls: a white body (one mesh) and two grey wings that fold on the ground and flap in the air.
  const wingGeo = [new THREE.BoxGeometry(0.15, 0.025, 0.34).translate(0, 0, -0.17), new THREE.BoxGeometry(0.15, 0.025, 0.34).translate(0, 0, 0.17)];
  const wingMat = mat('silver');
  const gulls: Gull[] = GULL_HOMES.map((home, i) => {
    const r = new THREE.Group();
    group.add(r);
    const body = baked(r, (g) => {
      const b = ball(g, 0.12, 'white', 0, 0.2, 0, 1);
      b.scale.set(1.5, 0.95, 1);
      ball(g, 0.075, 'white', 0.17, 0.3, 0, 1);
      box(g, 0.08, 0.025, 0.03, 'gold', 0.27, 0.29, 0, 0);
      box(g, 0.14, 0.03, 0.12, 'steel', -0.2, 0.22, 0, 0).rotation.z = 0.3;
      for (const z of [-0.035, 0.035]) box(g, 0.02, 0.12, 0.02, 'clay', 0.02, 0.02, z, 0);
      box(g, 0.02, 0.02, 0.02, 'ink', 0.21, 0.33, 0.055, 0);
      box(g, 0.02, 0.02, 0.02, 'ink', 0.21, 0.33, -0.055, 0);
    });
    const wings = [-1, 1].map((side, k) => {
      const w = new THREE.Group();
      w.position.set(-0.04, 0.25, side * 0.07);
      const m = new THREE.Mesh(wingGeo[k]!, wingMat);
      m.castShadow = false;
      w.add(m);
      body.add(w);
      return w;
    });
    r.position.set(home[0], 0, home[1]);
    return { root: r, body, wings, home, phase: i * 2.1, flying: 0, away: false };
  });

  // Crabs on the wet sand.
  const crabs = CRABS.map(([cx, cz]) => {
    const crab = baked(group, crabModel);
    crab.position.set(cx, 0, cz);
    return crab;
  });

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
      // Crabs: short sideways dashes with pauses.
      crabs.forEach((crab, i) => {
        const c = t * 0.45 + i * 0.37;
        crab.position.x = CRABS[i]![0] + 1.1 * Math.sin((Math.floor(c) + Math.min(1, (c % 1) * 2.2)) * 1.7);
        crab.position.y = (c % 1) < 0.45 ? Math.abs(Math.sin(t * 30)) * 0.012 : 0;
      });
      SMOKE.forEach(([x, y, z], i) => [0, 1, 2].forEach((k) => {
        const age = (t * 0.3 + k / 3) % 1;
        const size = (0.5 + age * 1.6) * Math.min(1, (1 - age) * 3);
        puffs.setMatrixAt(i * 3 + k, m4.makeScale(size, size, size).setPosition(x + age * 0.5 + Math.sin(t + k) * 0.08, y + age * 2, z - age * 0.2));
      }));
      puffs.instanceMatrix.needsUpdate = true;
      for (const g of gulls) {
        const far = Math.hypot(px - g.home[0], pz - g.home[1]);
        if (!g.away && far > 15) {
          g.root.visible = false;
          continue;
        }
        if (!g.away) g.root.visible = true;
        const near = Math.hypot(px - g.root.position.x, pz - g.root.position.z);
        if (!g.away && near < SCARE) g.away = true;
        if (g.away) {
          g.flying += dt;
          const dx = g.root.position.x - px, dz = g.root.position.z - pz;
          const len = Math.hypot(dx, dz) || 1;
          g.root.position.x += (dx / len * 2.2 + 0.4) * dt;
          g.root.position.z += (dz / len * 1.2 + 1.6) * dt;
          g.root.position.y = Math.min(7, g.root.position.y + 1.6 * dt);
          g.root.rotation.y = Math.atan2(-(dz / len + 0.7), dx / len + 0.2);
          for (const [k, w] of g.wings.entries()) w.rotation.set((k ? -1 : 1) * (0.3 + Math.sin(t * 16 + g.phase) * 0.7), 0, 0);
          g.root.visible = g.flying < 5;
          // Lands back home only while you are well away.
          if (g.flying > 9 && far > SCARE + 3) {
            g.away = false;
            g.flying = 0;
            g.root.visible = true;
            g.root.position.set(g.home[0], 0, g.home[1]);
          }
        } else {
          const a = t * 0.25 + g.phase;
          g.root.position.set(g.home[0] + Math.sin(a) * 0.5, 0, g.home[1] + Math.sin(a * 2) * 0.22);
          g.root.rotation.y = -Math.atan2(Math.cos(a * 2) * 0.44, Math.cos(a) * 0.5);
          g.body.rotation.z = Math.max(0, Math.sin(t * 2.3 + g.phase)) ** 6 * -0.45;
          for (const [k, w] of g.wings.entries()) w.rotation.set(0, k ? -1.4 : 1.4, 0); // folded back along the body
        }
      }
    },
    dispose() {
      for (const w of wingGeo) w.dispose();
      puffs.dispose();
      puffs.geometry.dispose();
      (puffs.material as THREE.Material).dispose();
    },
  };
}
