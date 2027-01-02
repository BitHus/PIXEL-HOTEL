// Maud's corner: the dog lights up like every usable thing while it waits for a home; once it lives with you only a tap on Maud flashes.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DOG_CORNER, dogCornerFront } from '@pixel-hotel/shared';
import { pickCue } from '../core/nearCue.ts';
import { createDogCorner, type DogCornerHooks } from './dogCorner3d.ts';

const hooks = { gems: () => 0, me: () => ({ x: 0, z: 0 }), here: () => true, toast: () => {}, changed: () => {} } as unknown as DogCornerHooks;
const view = (name: string | null) => ({ name, price: 300, corner: true, canDig: false }) as unknown as Parameters<typeof createDogCorner>[3];

describe('dog corner', () => {
  it('where you meet the dog its ring and bubble are lit; adopted = nothing lights', () => {
    const f = dogCornerFront();
    const me = { x: f.x / 32, z: f.y / 32 };
    expect(pickCue([createDogCorner(hooks, new THREE.Group(), false, view(null)).cue()], me, null)?.act).toBe('adopt');
    expect(pickCue([createDogCorner(hooks, new THREE.Group(), false, view('Maple')).cue()], me, null)).toBeNull();
    expect(me.x).toBeLessThan(DOG_CORNER.col);
  });
});
