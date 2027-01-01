import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { guestLook, MAKER_LOOK } from '@pixel-hotel/shared';
import { SHADOW_ONLY_LAYER } from '../../room/mergeStatic.ts';
import { Character } from '../../character.ts';
import { fadeMesh } from '../ghostMats.ts';
import { guestLook3d } from '../guestDress3d.ts';
import { lookOf } from '../look3d.ts';
import { OUTFITS } from '../rugged/wardrobe.ts';
import { dollShade } from './dollShadow.ts';
import { blockyFigureOf, TOWN_DETAIL_TRIS } from './figure.ts';
import { mergeDollShadows } from '../../square/dollShadows3d.ts';

const bodyOf = (c: Character): THREE.SkinnedMesh => c.root.children.find((o) => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
const shadeOf = (c: Character): THREE.SkinnedMesh => bodyOf(c).userData.shade as THREE.SkinnedMesh;
const start = lookOf(MAKER_LOOK);

describe('the light shadow of a doll', () => {
  it('uses the disc only when the sun does not cast the doll shadow', () => {
    const c = new Character(start, { x: 0, y: 0 }, 100);
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    new THREE.Scene().add(c.root, sun);
    const disc = c.root.getObjectByName('contactShadow')!;
    c.update(0, 0);
    expect(disc.visible).toBe(false);
    sun.castShadow = false;
    c.update(0, 1);
    expect(disc.visible).toBe(true);
    // Townsfolk can have their disc hidden by mergeDollShadows even on Low.
    c.root.traverse((o) => { o.castShadow = false; });
    disc.visible = false;
    c.update(0, 2);
    expect(disc.visible).toBe(false);
    c.dispose();
  });

  it('a shared townsfolk disc is not drawn over a sun shadow, and comes back without the sun', () => {
    const c = new Character(start, { x: 0, y: 0 }, 100);
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    const scene = new THREE.Scene().add(c.root, sun);
    const merged = mergeDollShadows(scene, [c.root]);
    const own = c.root.getObjectByName('contactShadow')!;
    const size = (): number => {
      const m = new THREE.Matrix4();
      merged.mesh!.getMatrixAt(0, m);
      return m.determinant();
    };
    c.update(0, 0);
    merged.sync();
    expect(size()).toBe(0);
    sun.castShadow = false;
    c.update(0, 1);
    merged.sync();
    expect(size()).toBeGreaterThan(0);
    expect(own.visible).toBe(false); // never drawn twice
    merged.dispose();
    c.dispose();
  });

  it('casts in the body\'s place: seen by the sun only, on the same bones, under half the triangles, the same size', () => {
    for (const look of [start, ...Object.values(OUTFITS)]) {
      const { geo, mats } = blockyFigureOf(look);
      const shade = dollShade(geo, mats).geo;
      expect(shade.index!.count).toBeLessThan(geo.index!.count / 2);
      const [a, b] = [geo, shade].map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)) as [THREE.Box3, THREE.Box3];
      expect(a.min.distanceTo(b.min)).toBeLessThan(0.09);
      expect(a.max.distanceTo(b.max)).toBeLessThan(0.09);
    }
    const c = new Character(start, { x: 0, y: 0 }, 100);
    const [body, shade] = [bodyOf(c), shadeOf(c)];
    expect([body.castShadow, shade.castShadow]).toEqual([false, true]);
    expect(shade.layers.mask).toBe(1 << SHADOW_ONLY_LAYER);
    expect(shade.skeleton).toBe(body.skeleton);
    c.dispose();
  });

  it('a change of clothes brings the shadow of the new clothes', () => {
    const c = new Character(start, { x: 0, y: 0 }, 100);
    const was = shadeOf(c).geometry;
    c.setLook(OUTFITS.adventurer!);
    expect(shadeOf(c).geometry).not.toBe(was);
    expect(bodyOf(c).children.filter((o) => o === shadeOf(c))).toHaveLength(1);
    c.dispose();
  });
});

describe('the review of 30 Dec', () => {
  it('a guest keeps to the triangle target: 98 in 100 under it, the fullest at most a sixth over', () => {
    const tris = Array.from({ length: 400 }, (_, i) => blockyFigureOf(guestLook3d(guestLook(i))).geo.index!.count / 3);
    expect(tris.filter((n) => n < TOWN_DETAIL_TRIS).length).toBeGreaterThanOrEqual(392);
    expect(Math.max(...tris)).toBeLessThan(TOWN_DETAIL_TRIS * (7 / 6));
  });

  it('spurs do not depend on which doll was built first: off under a long robe, on without one', () => {
    const boots = { ...start, shoesStyle: 'riding_boots' };
    const metal = (look: typeof start): number => {
      const { geo, mats } = blockyFigureOf(look);
      return geo.groups.filter((g) => (mats[g.materialIndex!] as THREE.MeshStandardMaterial).metalness > 0).reduce((n, g) => n + g.count, 0);
    };
    const [free, robe] = [boots, { ...boots, outer: 'tabard' }];
    const bare = { ...robe, shoesStyle: undefined };
    const spurs = metal(free) - metal({ ...free, shoesStyle: undefined });
    expect(spurs).toBeGreaterThan(0);
    expect(metal(robe) - metal(bare as typeof start)).toBeLessThan(spurs); // built after the free boots: the kept slot must not come back
  });

  it('a doll that is finished while it is faded stays see-through, and gets its own new materials back afterwards', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    const c = new Character({ ...OUTFITS.fisher!, legsColor: OUTFITS.feast!.legsColor }, { x: 0, y: 0 }, 100, 1, true);
    const body = bodyOf(c);
    const waiting = body.geometry;
    fadeMesh(body, true);
    while (frames.length) frames.shift()!(0);
    vi.unstubAllGlobals();
    expect(body.geometry).not.toBe(waiting);
    const seen = [body.material].flat();
    expect(seen.every((m) => m.transparent && m.opacity < 1)).toBe(true);
    expect(shadeOf(c).castShadow).toBe(true);
    c.setLook(start); // new clothes while the connection is still away
    expect([bodyOf(c).material].flat().every((m) => m.transparent)).toBe(true);
    fadeMesh(bodyOf(c), false);
    expect([bodyOf(c).material].flat()).toEqual(blockyFigureOf(start).mats);
    c.dispose();
  });
});
