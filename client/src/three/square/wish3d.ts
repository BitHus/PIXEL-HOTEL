// JOYS D5 (IDEAS-14DEC F3): A WISH AT THE FOUNTAIN. A tap on the water or the statue (the rim still seats you): you walk up, a little
// pebble of light arcs in, a splash, and today's wish line (shared wish.ts). Free, no reward, nothing saved. Look and sound only.
import * as THREE from 'three';
import { BUILD_CELL, fountainRect, wishLine, type PaletteName, type Point } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { hex } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { wishSpot } from './fountainSeats3d.ts';

/** You throw from at most this far from the fountain's middle (cells); farther off, you walk up to WISH_STAND first. */
const WISH_REACH = 4.4;
const WISH_STAND = 3.6;
const FLY_S = 0.5;
const SPLASH_S = 0.7;
const DROPS = 10;

export interface Wish3dHooks {
  me: OwnAvatar3d;
  toast: Toast;
  walkThen(to: Point, then: () => void): void;
  /** Where the splash is drawn (the square's scene). */
  parent(): THREE.Object3D;
}

/** Whole days on the player's own clock (one wish line a day). */
const localDay = (now: number): number => Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / 86_400_000);

export function createWish3d(h: Wish3dHooks) {
  const group = new THREE.Group();
  group.name = 'wish';
  const glow = (tone: PaletteName): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: hex(tone), transparent: true, depthWrite: false });
  const dropMat = glow('white');
  const ringMat = glow('cyan');
  const coinMat = glow('gold');
  const coin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), coinMat);
  const dropGeo = new THREE.SphereGeometry(0.05, 5, 4);
  const drops = Array.from({ length: DROPS }, () => new THREE.Mesh(dropGeo, dropMat));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 20).rotateX(-Math.PI / 2), ringMat);
  group.add(coin, ring, ...drops);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  /** Seconds since the throw, < 0 = nothing shows. */
  let age = -1;

  const toss = (spot: { x: number; y: number; z: number }): void => {
    const p = h.me.c.root.position;
    from.set(p.x, p.y + 1.1, p.z);
    to.set(spot.x, spot.y + 0.08, spot.z);
    age = 0;
    h.parent().add(group);
  };

  const stop = (): void => {
    age = -1;
    group.removeFromParent();
  };

  return {
    /** A tap ray: true when it meant the water or the statue (the wish is on its way). */
    tap(ray: THREE.Raycaster): boolean {
      const spot = wishSpot(ray);
      const f = fountainRect();
      if (!spot || !f) return false;
      const cx = f.c + f.w / 2;
      const cz = f.r + f.h / 2;
      const wish = (): void => {
        const me = h.me.pos;
        if (!h.me.c.seated) h.me.c.face(Math.atan2(spot.x * BUILD_CELL - me.x, spot.z * BUILD_CELL - me.y));
        toss(spot);
      };
      const dx = h.me.pos.x / BUILD_CELL - cx;
      const dz = h.me.pos.y / BUILD_CELL - cz;
      const d = Math.hypot(dx, dz);
      if (d <= WISH_REACH) wish();
      else h.walkThen({ x: (cx + (dx / d) * WISH_STAND) * BUILD_CELL, y: (cz + (dz / d) * WISH_STAND) * BUILD_CELL }, wish);
      return true;
    },
    update(dt: number): void {
      if (age < 0) return;
      const before = age;
      age += dt;
      const fly = Math.min(1, age / FLY_S);
      coin.visible = age < FLY_S;
      coin.position.lerpVectors(from, to, fly);
      coin.position.y += Math.sin(fly * Math.PI) * 0.9;
      const k = (age - FLY_S) / SPLASH_S;
      const wet = k >= 0;
      ring.visible = wet;
      for (const m of drops) m.visible = wet;
      if (!wet) return;
      if (before < FLY_S) {
        audio3d.sfx('splash');
        h.toast(`Your wish: "${wishLine(localDay(Date.now()))}"`);
      }
      ring.position.copy(to);
      ring.scale.setScalar(1 + k * 4);
      ringMat.opacity = Math.max(0, 0.9 * (1 - k));
      dropMat.opacity = Math.max(0, 1 - k * k);
      drops.forEach((m, i) => {
        const a = (i / DROPS) * Math.PI * 2;
        const r = 0.45 * k * (i % 2 ? 1 : 0.6);
        m.position.set(to.x + Math.cos(a) * r, to.y + Math.sin(Math.min(1, k) * Math.PI) * (i % 2 ? 0.55 : 0.85), to.z + Math.sin(a) * r);
      });
      if (k >= 1) stop();
    },
    stop,
  };
}
