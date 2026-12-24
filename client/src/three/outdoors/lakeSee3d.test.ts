import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { clearPosts, cutForCatch, seePoints, seeStep, setLakeSee, setPosts } from './lakeSee3d.ts';

describe('F3 the window in the scenery', () => {
  it('opens and closes softly, at once with reduced motion', () => {
    expect(seeStep(0, true, 130, false)).toBeCloseTo(0.5);
    expect(seeStep(0.9, true, 130, false)).toBe(1);
    expect(seeStep(0.1, false, 130, false)).toBe(0);
    expect(seeStep(0, true, 1, true)).toBe(1);
  });

  it('the points to keep free run from the angler over the rod tip to the bobber; none without a picture', () => {
    setLakeSee({ a: new THREE.Vector3(0, 0, 0), b: new THREE.Vector3(4, -0.1, 0) }, 16, false);
    const pts = seePoints();
    expect(Math.max(...pts.map((p) => p.y))).toBeGreaterThan(1.6);
    expect(pts[pts.length - 1]!.x).toBeCloseTo(4);
    setLakeSee(null, 16, false);
    expect(seePoints()).toEqual([]);
  });

  it('a walk opens the crowns but is no picture: the pier board stays', () => {
    setLakeSee({ a: new THREE.Vector3(0, 0, 0), b: null, walk: true }, 16, false);
    expect(seePoints()).toEqual([]);
    setLakeSee(null, 16, true);
  });

  it('a lamp post goes as a whole when it stands in front of the angler, not when it stands behind', () => {
    const m = new THREE.MeshStandardMaterial();
    const root = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), m));
    cutForCatch(root);
    const sh = { uniforms: {} as Record<string, { value: THREE.Vector3[] }>, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    ((root.children[0] as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, undefined as never);
    const gone = (z: number): number => {
      setPosts([{ x: 0.3, z }]);
      setLakeSee({ a: new THREE.Vector3(0, 0, 0), b: null }, 16, true);
      clearPosts(0, 16, true); // the camera stands on +z
      return sh.uniforms.uSeePost!.value[0]!.y;
    };
    expect(gone(0.4)).toBe(1);
    expect(gone(-0.8)).toBe(0);
    setLakeSee(null, 16, true);
    setPosts([]);
    clearPosts(0, 16, true);
  });

  it('copies shared materials, keeps the animated ones, the skipped meshes and the see-through ones', () => {
    const shared = new THREE.MeshStandardMaterial();
    const glass = new THREE.MeshStandardMaterial();
    const water = new THREE.MeshStandardMaterial({ transparent: true });
    const geo = new THREE.BoxGeometry();
    const mesh = (m: THREE.Material): THREE.Mesh => new THREE.Mesh(geo, m);
    const a = mesh(shared);
    const b = mesh(shared);
    const lamp = mesh(glass);
    const pond = mesh(water);
    const ground = mesh(shared);
    const root = new THREE.Group().add(a, b, lamp, pond, ground);
    cutForCatch(root, new Set([ground]), new Set([glass]));
    expect(a.material).not.toBe(shared);
    expect(a.material).toBe(b.material);
    expect(lamp.material).toBe(glass);
    expect(pond.material).toBe(water);
    expect(ground.material).toBe(shared);
    const sh = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    (a.material as THREE.Material).onBeforeCompile(sh as never, undefined as never);
    expect(sh.fragmentShader).toContain('discard;');
    expect(sh.fragmentShader).toContain('float seeDot');
    expect((a.material as THREE.Material).customProgramCacheKey()).not.toBe(shared.customProgramCacheKey());
  });
});
