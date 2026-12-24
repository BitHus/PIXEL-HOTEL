// SOUTH BEACH, the World (registered for the room shape 'south_beach'): painted ground and tidal sea (beachGround3d.ts), the rolling swash
// (square/beachSwash3d.ts), everything built or washed ashore (beachModels.ts) and the dune woods, baked per part of the shore so the camera and
// the sun only draw what they see, the life on it (beachLife3d.ts) and the lighthouse lamp with its beam. The hour and the season are the
// town's. What stands between the camera and you opens (nature/paint3d.ts peephole). Draws only; the things you use are beachThings3d.ts.
import * as THREE from 'three';
import { beachCell, beachCoast, beachNorth, beachPathDist, SOUTH_BEACH, SOUTH_BEACH_TOWER_H, type Room } from '@pixel-hotel/shared';
import { createSkyBackdrop } from '../fx/skyDome3d.ts';
import { hex, reducedMotion } from '../kit.ts';
import { setNearCut, setPeephole } from '../nature/paint3d.ts';
import { bush, flowers, grass, rock, tree } from '../nature/plants3d.ts';
import { instanced, placeAt } from '../outdoors/outdoorKit.ts';
import { createBeachSwash } from '../square/beachSwash3d.ts';
import { bakedGlow, bakedSolid, bakeParts, freeTemplate, joinBaked } from '../square/squareBake.ts';
import { createHourGrade, townHour } from '../square/townNight3d.ts';
import { natureLook } from '../square/townNature3d.ts';
import { woodsDress } from '../woods/woodsSeason.ts';
import type { World } from '../world.ts';
import { createBeachGround } from './beachGround3d.ts';
import { beachShore, groundY, SLOPE } from './beachLand.ts';
import { createBeachLife } from './beachLife3d.ts';
import { bellFrame, cave, cove, duneBits, gate, harbour, keeperHut, lighthouse, market, palm, pier, tidePools, towerWalk, wreck } from './beachModels.ts';

/** The baked parts of the shore (cells): small enough that a phone view holds two or three. */
const CHUNK = { x: 14, z: 22 } as const;
const rnd = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** What grows: a wood on the northern dunes, dune grass and bushes at its foot and on the hills, a few palms by the sand. */
function plants(root: THREE.Group, snow: boolean): void {
  const look = natureLook(snow);
  for (let j = 0; j < 7; j++) for (let i = -9; i < 57; i++) {
    const x = i * 2.05 + rnd(i, j) * 1.3;
    const z = beachNorth(x) - 1.1 - j * 1.75 - rnd(j, i) * 1;
    if (z < -12.5 || Math.abs(x - 11.5) < 3.4 || (z > -2.6 && x > -5 && x < 24.5)) continue;
    if (rnd(i + 3, j + 9) < 0.2) continue;
    const g = new THREE.Group();
    g.position.y = groundY(x, z) - 0.05;
    root.add(g);
    if (j === 0 && rnd(i, 40) < 0.6) bush(g, x, z, 0.75 + rnd(i, 7) * 0.5, i + 50, look, rnd(i, 8) < 0.4);
    else tree(g, rnd(i, j + 20) < 0.62 ? 'pine' : rnd(j, i) < 0.5 ? 'birch' : 'oak', x, z, 0.85 + rnd(i, j + 5) * 0.4, i * 7 + j, look, true);
  }
  for (let k = 0; k < 420; k++) {
    const x = 1 + rnd(k, 1) * 94;
    const z = 2 + rnd(k, 2) * 20;
    if (beachCell(Math.floor(x), Math.floor(z)) !== 'sand' || beachPathDist(x, z) < 1.2 || beachCoast(x) - z < 4) continue;
    const near = z - beachNorth(x);
    const hill = groundY(x, z);
    if (near > 3.2 && hill < 0.25 && k % 9) continue;
    const g = new THREE.Group();
    g.position.y = hill;
    root.add(g);
    if (k % 17 === 0) flowers(g, x, z, 0.5, k, look, 6);
    else if (k % 29 === 0) rock(g, x, z, 0.5, k, look);
    else grass(g, x, z, 1 + rnd(k, 3) * 0.6, k, look, 6);
  }
  for (const [x, z, s] of [[2.6, 13.4, 1], [15.8, 5.4, 1.1], [32.6, 5.6, 1], [40.6, 7.2, 1.15], [41.8, 9, 0.9], [49.2, 14.4, 1], [70, 7.6, 1.1], [71.4, 8.6, 0.9]] as const) palm(root, x, groundY(x, z), z, s, x, snow);
}

/** Winter lies on every top face above the knee. */
function snowTops(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const c = g.getAttribute('color');
  const w = new THREE.Color(hex('white')).lerp(new THREE.Color(hex('silver')), 0.12);
  for (let i = 0; i < p.count; i += 3) {
    if ((n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3 < 0.62 || p.getY(i) < 0.3) continue;
    const [x, z] = [p.getX(i), p.getZ(i)];
    // Hobb keeps his stairs and terrace swept; the wall round them wears an unbroken white cap.
    const r = Math.hypot(x - SOUTH_BEACH.tower.x, z - SOUTH_BEACH.tower.y);
    if (r < 5.6 && p.getY(i) < SOUTH_BEACH_TOWER_H + 0.1) continue;
    if (r >= 5.6 && rnd(Math.floor(x * 2), Math.floor(z * 2)) < 0.16) continue;
    for (let k = i; k < i + 3; k++) c.setXYZ(k, w.r, w.g, w.b);
  }
}

export interface BeachView {
  group: THREE.Group;
  snow: boolean;
  dark(): number;
  me: THREE.Vector3;
  /** The tide now (1 = high water) and whether the way to the cave is open. */
  setSea(level: number): void;
  setInCave(on: boolean): void;
  setLamp(lit: boolean): void;
}
let view: BeachView | null = null;
export const beachView3d = (): BeachView | null => view;

export function buildSouthBeachWorld(_room: Room, snow = woodsDress().snow): World {
  const b = SOUTH_BEACH;
  const group = new THREE.Group();
  group.name = 'south-beach';
  createSkyBackdrop(group, -9);
  const land = createBeachGround(group, snow);
  let level = 1;
  const shore = beachShore(() => level);
  const swash = createBeachSwash(group, [
    { shape: shore, x0: 20.5, x1: 73, step: 0.35, fade: 1.2, slope: { from: beachCoast, k: SLOPE } },
  ], snow);

  // ---------- everything that stands still ----------
  const root = new THREE.Group();
  const roof = new THREE.Group();
  gate(root);
  harbour(root);
  pier(root);
  market(root);
  cove(root, snow);
  duneBits(root);
  bellFrame(root, groundY(b.secrets.bell.x, b.secrets.bell.y));
  tidePools(root);
  wreck(root);
  cave(root, roof);
  keeperHut(root);
  lighthouse(root);
  plants(root, snow);
  const chunks = new Map<string, THREE.BufferGeometry[]>();
  const parts = bakeParts(root);
  freeTemplate(root);
  for (const part of parts.solid) {
    const k = `${Math.floor(part.cx / CHUNK.x)},${Math.floor((part.cz + 2) / CHUNK.z)}`;
    const list = chunks.get(k);
    if (list) list.push(part.geo);
    else chunks.set(k, [part.geo]);
  }
  const owned: THREE.BufferGeometry[] = [];
  const mesh = (geo: THREE.BufferGeometry | null, m: THREE.Material, name: string): THREE.Mesh => {
    const g = geo ?? new THREE.BufferGeometry();
    if (snow && m === bakedSolid) snowTops(g);
    owned.push(g);
    const out = new THREE.Mesh(g, m);
    out.name = name;
    out.castShadow = out.receiveShadow = m === bakedSolid;
    group.add(out);
    return out;
  };
  for (const [k, list] of chunks) mesh(joinBaked(list), bakedSolid, `beach-${k}`);
  mesh(parts.glow, bakedGlow, 'beach-glow');
  const roofParts = bakeParts(roof);
  freeTemplate(roof);
  const caveRoof = mesh(joinBaked(roofParts.solid.map((p) => p.geo)), bakedSolid, 'beach-cave-roof');

  // ---------- the lighthouse lamp and its beam ----------
  const lampMat = new THREE.MeshStandardMaterial({ color: hex('butter'), emissive: new THREE.Color(hex('gold')), emissiveIntensity: 0, roughness: 0.4 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 10), lampMat);
  lamp.position.set(b.tower.x, SOUTH_BEACH_TOWER_H + 1.3, b.tower.y);
  group.add(lamp);
  const beamGeo = new THREE.CylinderGeometry(0.3, 3.4, 30, 14, 1, true).rotateZ(Math.PI / 2).translate(15, 0, 0);
  const alpha = beamGeo.getAttribute('position');
  beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: alpha.count }, (_, i) => {
    const k = Math.max(0, 1 - alpha.getX(i) / 30);
    return [1, 0.86, 0.5, k * k];
  }).flat(), 4));
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.copy(lamp.position);
  beam.renderOrder = 3;
  group.add(beam);
  let lit = false;

  // Warm pools under the lanterns after dark (one instanced mesh).
  const N = 32;
  const px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = Math.max(0, 1 - Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2));
    px.set([255, 180, 95, Math.round(255 * k * k)], (j * N + i) * 4);
  }
  const poolTex = new THREE.DataTexture(px, N, N);
  poolTex.magFilter = THREE.LinearFilter;
  poolTex.needsUpdate = true;
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const lamps = [[9, 2.6], [14, 2.6], [10.15, 22.6], [12.85, 26.6], [10.15, 34], [7.3, 38.4], [15.7, 38.4], [18.6, 9.2], [24, 10.6], [31.5, 11.6], [38.4, 10.4], [27, 9.6], [39.5, 18.5], [76.8, 13.6], [81.9, 15.6], [79.9, 13.2], [89.4, 29.8]];
  const pools = instanced(new THREE.PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2), poolMat, lamps.map(([x, z]) => placeAt(x!, 0.06, z!)), undefined, false);
  pools.receiveShadow = false;
  pools.renderOrder = 2;
  group.add(pools);

  const life = createBeachLife(group, snow);

  // ---------- what a tap lands on: the level floor, the dunes, the lighthouse ----------
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h).rotateX(-Math.PI / 2).translate(b.w / 2, 0, b.h / 2), new THREE.MeshBasicMaterial());
  const tower = new THREE.Mesh(towerWalk(), flat.material);
  flat.visible = tower.visible = false;
  group.add(flat, tower);

  const grade = createHourGrade(group, townHour);
  const me = new THREE.Vector3(b.arrival.x, 0.6, b.arrival.y);
  const it: BeachView = {
    group, snow, me, dark: () => grade.dark,
    setSea: (v) => void (level = v),
    setInCave: (on) => void (caveRoof.visible = !on),
    setLamp: (on) => void (lit = on),
  };
  view = it;
  setNearCut(99);
  group.addEventListener('removed', () => {
    grade.restore();
    setPeephole(null);
    land.dispose();
    swash.dispose();
    life.dispose();
    poolTex.dispose();
    tower.geometry.dispose();
    for (const g of owned) g.dispose();
    if (view === it) view = null;
  });

  // The hole in what stands before you opens only while you are really behind something: two rays from your chest toward the camera.
  let camera: THREE.Camera | null = null;
  const solids = group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.material === bakedSolid);
  const ray = new THREE.Raycaster();
  const toCam = new THREE.Vector3();
  const side = new THREE.Vector3();
  let [open, looked, hiddenAt] = [0, 0, -9];
  const behind = (): boolean => {
    if (!camera) return false;
    camera.getWorldDirection(toCam).negate();
    side.set(toCam.z, 0, -toCam.x).normalize();
    return [-0.24, 0.24].every((k) => {
      ray.set(ray.ray.origin.copy(me).addScaledVector(side, k), toCam);
      ray.near = 1.1;
      ray.far = 40;
      return ray.intersectObjects(solids.filter((m) => m.visible), false).length > 0;
    });
  };

  let last = -1;
  return {
    group,
    floor: [flat, land.ground, tower],
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway() {},
    animate(t) {
      const dt = last < 0 ? 0 : Math.min(0.25, Math.max(0, t - last));
      last = t;
      grade.update(dt);
      const still = reducedMotion();
      const dark = grade.dark;
      land.update(t, dark, level);
      swash.update(Date.now() / 1000, still, me.x);
      if (t - looked > 0.12) {
        looked = t;
        if (behind()) hiddenAt = t;
      }
      open += ((t - hiddenAt < 0.4 ? 1 : 0) - open) * (still ? 1 : 1 - Math.exp(-9 * dt));
      if (!still) life.update(t, me.x, me.z);
      lampMat.emissiveIntensity = lit ? 0.7 + 2.2 * dark : 0.05;
      beam.visible = lit && dark > 0.1;
      beamMat.opacity = 0.34 * dark;
      if (!still) beam.rotation.y = t * 0.35;
      poolMat.opacity = (snow ? 0.32 : 0.6) * dark;
      pools.visible = dark > 0.02;
    },
    cull(cam) {
      camera = cam;
      // The lamp has its own plain material: it steps aside when the hole beside it opens.
      cam.getWorldDirection(toCam).negate();
      side.copy(lamp.position).sub(me);
      const nearer = side.dot(toCam);
      lamp.visible = !(open > 0.3 && nearer > 1.1 && side.addScaledVector(toCam, -nearer).length() < 1.7);
      setPeephole({ x: me.x, y: me.y + 0.2, z: me.z }, open, true);
    },
  };
}
