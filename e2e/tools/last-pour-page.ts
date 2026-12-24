// DEV: the page side of last-pour-sheet.mjs: draws The Last Pour alone, straight on (orthographic) or as the sheet's hero, transparent.
import * as THREE from 'three';
import { createMob, type MobKind, type MobOpts, type MobPose } from '../../client/src/three/mobs/createMob.ts';

interface Shot { kind?: MobKind; opts?: MobOpts; pose?: MobPose; yaw?: number; w: number; h: number; unit: number; cx: number; foot: number; hero?: boolean; off?: string[] }
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
document.body.append(renderer.domElement);

/** One picture as a data URL: `unit` = pixels per world unit, (cx, foot) = where the floor point under him lies in the picture. */
(window as unknown as { shoot: unknown }).shoot = (s: Shot): { url: string; tris: number; calls: number } => {
  const mob = createMob(s.kind ?? 'last_pour', s.opts);
  mob.update(s.pose ?? { t: 0.95 });
  for (const n of s.off ?? []) mob.root.getObjectByName(n)!.visible = false;
  const scene = new THREE.Scene();
  scene.add(mob.root);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#8a7a78', 1.9));
  const yaw = s.yaw ?? 0;
  const key = new THREE.DirectionalLight('#fff2dc', 2.6);
  key.position.set(-2, 4, 3.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  scene.add(key);
  renderer.setSize(s.w, s.h);
  let cam: THREE.Camera;
  if (s.hero) {
    const c = new THREE.PerspectiveCamera(30, s.w / s.h, 0.1, 50);
    c.position.set(Math.sin(yaw) * 6.2, 1.0, Math.cos(yaw) * 6.2);
    c.lookAt(0, 1.22, 0);
    cam = c;
  } else {
    const c = new THREE.OrthographicCamera(-s.cx / s.unit, (s.w - s.cx) / s.unit, s.foot / s.unit, (s.foot - s.h) / s.unit, 0.1, 40);
    c.position.set(Math.sin(yaw) * 10, 0, Math.cos(yaw) * 10);
    c.lookAt(0, 0, 0);
    cam = c;
  }
  renderer.render(scene, cam);
  const out = { url: renderer.domElement.toDataURL('image/png'), tris: renderer.info.render.triangles, calls: renderer.info.render.calls };
  mob.dispose();
  return out;
};
