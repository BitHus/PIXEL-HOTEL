import * as THREE from 'three';
import { TUNES } from '@pixel-hotel/shared';
import { loadPrefs } from '../../api/prefs.ts';
import { audio3d } from '../audio/audio3d.ts';
import { hex, reducedMotion } from '../kit.ts';
import type { TavernLifeHooks } from './tavernLife3d.ts';
import { shellPair, tideChimeClock } from './tideChime.ts';

/** A short wave with a glint of foam. One temporary sprite, no lamp light or change to the furniture batch. */
function reflection() {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex('sky');
  ctx.fillRect(2, 10, 18, 2);
  ctx.fillRect(7, 13, 9, 1);
  ctx.fillStyle = hex('cyan');
  ctx.fillRect(0, 9, 8, 2);
  ctx.fillRect(5, 7, 7, 2);
  ctx.fillRect(10, 8, 6, 2);
  ctx.fillRect(15, 9, 8, 2);
  ctx.fillRect(17, 7, 4, 2);
  ctx.fillStyle = hex('white');
  ctx.fillRect(6, 6, 5, 1);
  ctx.fillRect(14, 1, 1, 5);
  ctx.fillRect(12, 3, 5, 1);
  ctx.fillRect(3, 13, 2, 1);
  const map = new THREE.CanvasTexture(c);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true }));
  sprite.scale.set(1.05, 0.7, 1);
  sprite.name = 'tide-reflection';
  return sprite;
}

export function setupTideChime(h: Pick<TavernLifeHooks, 'storage' | 'room' | 'scene' | 'panels' | 'toScreen'>) {
  const clock = tideChimeClock(Date.now(), h.storage);
  const { room } = h;
  let pieces: typeof room.items | undefined;
  let shells: typeof room.items = [];
  let wave: { sprite: THREE.Sprite; from: THREE.Vector3; to: THREE.Vector3; age: number; still: boolean; chime: number; lamp: number } | undefined;

  function clear(): void {
    if (!wave) return;
    wave.sprite.removeFromParent();
    wave.sprite.material.map?.dispose();
    wave.sprite.material.dispose();
    wave = undefined;
  }

  /** Called on the kitchen's one-second tick. Leave the tide pending while the wall is cut away. */
  function check(now: number): void {
    if (!clock.due(now) || wave || document.hidden || h.panels.open || room.room.kind !== 'shop') return;
    if (room.items !== pieces) {
      pieces = room.items;
      shells = pieces.filter(i => i.typeId === 'shell_chime' || i.typeId === 'shell_lamp');
    }
    if (shells.length < 2) return;
    const tips = new Map<number, THREE.Vector3>();
    const visible = [];
    for (const { uid, typeId } of shells) {
      if (!room.model(uid)?.visible) continue;
      const centre = room.centreOf(uid);
      const tip = room.topOf(uid);
      if (!centre || !tip) continue;
      tip.y += 0.32;
      const p = h.toScreen(tip);
      if (p.x < 18 || p.x > innerWidth - 18 || p.y < 48 || p.y > innerHeight - 80) continue;
      tips.set(uid, tip);
      visible.push({ uid, typeId, ...centre });
    }
    const pair = shellPair(visible);
    if (!pair || !clock.claim(now)) return;
    const prefs = h.storage && loadPrefs(h.storage);
    const still = reducedMotion() || !!prefs?.reduceShake || !!prefs?.reduceEffects;
    const sprite = reflection();
    const from = tips.get(pair.lamp)!;
    const to = tips.get(pair.chime)!;
    wave = { sprite, from, to, age: 0, still, ...pair };
    sprite.position.copy(still ? to : from);
    h.scene.add(sprite);
    // The sound bus handles mute and volume. The full tune stays available by tapping the chime.
    const notes = TUNES.shell_chime;
    if (notes) audio3d.tune(notes.slice(0, 2));
  }

  function update(dt: number): void {
    if (!wave) return;
    wave.age += dt;
    const t = wave.age / 1.65;
    if (t >= 1 || !room.model(wave.chime)?.visible || !room.model(wave.lamp)?.visible) return clear();
    if (wave.still) return;
    const u = Math.min(1, t * 1.4);
    wave.sprite.position.lerpVectors(wave.from, wave.to, u);
    wave.sprite.position.y += Math.sin(Math.PI * u) * 0.24;
    wave.sprite.material.opacity = Math.min(1, (1 - t) * 5);
  }

  return { check, update, clear };
}
