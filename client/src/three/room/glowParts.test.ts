import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dropFlames, flames } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { glowPartsOf, markGlowParts, setGlowLevel } from './glowParts.ts';
import { staticMeshes } from './mergeStatic.ts';

describe('glow parts of lamps (3D on/off)', () => {
  it('glass_lamp: the cyan glass leaves the batch, gets its own material and dims to 0', () => {
    const model = furnitureModel('glass_lamp', 32, 32);
    const before = staticMeshes(model).length;
    const parts = markGlowParts(model);
    expect(parts.length).toBeGreaterThan(0);
    // Not the flame, and no longer merged into the room batch.
    const fire = new Set(flames.map((f) => f.mesh));
    for (const p of parts) expect(fire.has(p)).toBe(false);
    expect(staticMeshes(model).length).toBe(before - parts.length);
    // Own material copies: dimming one lamp never dims another.
    const other = furnitureModel('glass_lamp', 32, 32);
    const otherGlow = other.children.find((o) => o instanceof THREE.Mesh && (o.material as THREE.MeshStandardMaterial).emissiveIntensity > 0 && !flames.some((f) => f.mesh === o)) as THREE.Mesh;
    const shared = (otherGlow.material as THREE.MeshStandardMaterial).emissiveIntensity;
    setGlowLevel(glowPartsOf(model), 0);
    for (const p of parts) expect(p.material.emissiveIntensity).toBe(0);
    expect((otherGlow.material as THREE.MeshStandardMaterial).emissiveIntensity).toBe(shared);
    setGlowLevel(parts, 1);
    for (const p of parts) expect(p.material.emissiveIntensity).toBe(p.userData.glowBase);
    dropFlames(model);
    dropFlames(other);
  });
  it('lantern_post glass is a glow part too', () => {
    const model = furnitureModel('lantern_post', 32, 32);
    expect(markGlowParts(model).length).toBeGreaterThan(0);
    dropFlames(model);
  });
});

describe('dropFlames (kit.flames leak)', () => {
  it('a rebuilt model takes its flames out of the shared list', () => {
    const start = flames.length;
    const a = furnitureModel('glass_lamp', 32, 32);
    const b = furnitureModel('glass_lamp', 32, 32);
    expect(flames.length).toBe(start + 2);
    expect(dropFlames(a)).toHaveLength(1);
    expect(flames.length).toBe(start + 1);
    expect(flames.some((f) => f.mesh.parent === b)).toBe(true);
    dropFlames(b);
    expect(flames.length).toBe(start);
  });
});
