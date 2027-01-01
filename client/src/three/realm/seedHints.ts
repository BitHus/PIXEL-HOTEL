import * as THREE from 'three';
import {
  arePartners, companionsOf, feetCell, getMaterialType, inRealmReach, parseRealmKey,
  realmKey, realmKeyNeighbours, realmPlantProblem, realmTreeAt, realmTreeTrunkAt, splicePreview,
  type Plant, type RealmBody, type RealmCell, type RealmGrid, type RealmState, type SeedId,
} from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import './seedHints.css';

/** Work outwards from partners so an empty field costs no grid scan. */
export function companionSpots(realm: RealmState, g: RealmGrid, seed: SeedId, body: RealmBody, bonus: number, other: number, now: number, plus = 0) {
  const feet = feetCell(body);
  const seen = new Set<string>();
  const spots: RealmCell[] = [];
  if (!companionsOf(seed).length) return spots;
  for (const [key, plant] of Object.entries(realm.plants)) {
    if (plant.with || !arePartners(seed, plant.seed)) continue;
    for (const k of realmKeyNeighbours(key)) {
      if (seen.has(k)) continue;
      seen.add(k);
      const c = parseRealmKey(k);
      if (!c || !inRealmReach(feet, c, bonus) || realmPlantProblem(realm, g, c, seed, body, bonus, other, plus)) continue;
      if (!realmTreeAt(realm, g, c, now) && !realmTreeTrunkAt(realm, g, { ...c, y: c.y + 1 }, now)) spots.push(c);
    }
  }
  return spots;
}

export function mixHint(plant: Plant, seed: SeedId, found: readonly string[], now: number) {
  const p = splicePreview(plant, seed, found, now);
  if (p.status === 'known' && p.result) return { icon: p.result, label: getMaterialType(p.result).name, hidden: false };
  // Only draw the actual outline once the clue ladder permits it.
  if (p.status === 'new') return { icon: p.silhouette, label: '?', hidden: true };
  return null;
}

function leafTiles() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#51de6b66';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#93ff91';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 60, 60);
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(32, 43);
    ctx.quadraticCurveTo(32 + sign * 24, 43, 32 + sign * 21, 21);
    ctx.quadraticCurveTo(32, 21, 32, 43);
    ctx.fillStyle = '#ceff89';
    ctx.fill();
    ctx.strokeStyle = '#155a38';
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  return { geometry, material };
}

export function seedHints(scene: THREE.Scene, ui: HTMLElement) {
  let tiles: THREE.InstancedMesh | undefined;
  let previous: RealmState | undefined, stamp = '', until = 0;
  let tag: HTMLDivElement | undefined, last = '';
  let mix: { plant: Plant; seed: SeedId; found: readonly string[]; hint: ReturnType<typeof mixHint> } | undefined;
  return {
    hide() {
      if (tiles) tiles.visible = false;
      if (tag) tag.hidden = true;
    },
    field(realm: RealmState, g: RealmGrid, seed: SeedId, body: RealmBody, bonus: number, other: number, now: number, plus = 0) {
      const key = [realmKey(feetCell(body)), seed, bonus, other, plus].join('/');
      if (previous !== realm || key !== stamp || now >= until) {
        previous = realm;
        stamp = key;
        until = now + 500;
        const cells = companionSpots(realm, g, seed, body, bonus, other, now, plus);
        if (cells.length > (tiles?.instanceMatrix.count ?? 0)) {
          const { geometry, material } = tiles ?? leafTiles();
          tiles?.removeFromParent();
          tiles?.dispose();
          tiles = new THREE.InstancedMesh(geometry, material, Math.max(16, cells.length));
          scene.add(tiles);
        }
        if (tiles) {
          tiles.count = cells.length;
          cells.forEach(({ x, y, z }, i) => tiles!.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + 0.5, y + 1.02, z + 0.5)));
          tiles.instanceMatrix.needsUpdate = true;
          tiles.boundingSphere = null;
        }
      }
      if (tiles) tiles.visible = tiles.count > 0;
    },
    mix(plant: Plant, seed: SeedId, found: readonly string[], now: number, x: number, y: number) {
      if (now >= plant.readyAt || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return;
      // The clue ladder can inspect every discovery. Resolve it once per target, even while the camera moves.
      if (mix?.plant !== plant || mix.seed !== seed || mix.found !== found) {
        mix = { plant, seed, found, hint: mixHint(plant, seed, found, now) };
      }
      const { hint } = mix;
      if (!hint) return;
      if (!tag) {
        tag = document.createElement('div');
        tag.className = 'realm-mix-hint';
        ui.appendChild(tag);
      }
      const key = hint.label + hint.icon;
      if (key !== last) {
        last = key;
        tag.textContent = hint.label;
        if (hint.icon) {
          const img = document.createElement('img');
          img.src = materialIconUrl(hint.icon);
          img.alt = '';
          tag.prepend(img);
        }
        tag.classList.toggle('unknown', hint.hidden);
      }
      tag.hidden = false;
      tag.style.left = Math.round(Math.max(100, Math.min(innerWidth - 100, x))) + 'px';
      tag.style.top = Math.round(Math.max(50, y)) + 'px';
    },
  };
}
