import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { showpieceLate } from '../models/showpieces.ts';
import { ruleOf, SCALE_RULE_IDS, scaleFault } from './scaleRules.ts';

describe('the big things keep their size beside the doll (owner 27 Dec: "super small")', () => {
  // A shape that is a file of its own is only its stand-in here: showpieces.test.ts measures the file, `npm run model-review` holds it to its rule.
  it.each(SCALE_RULE_IDS.filter((id) => !showpieceLate(id)))('%s', (id) => {
    const t = getFurnitureType(id);
    const g = furnitureModel(id, t.w, t.d);
    g.updateMatrixWorld(true);
    const box = new THREE.Box3();
    // What stands there at rest: hidden work parts do not count.
    g.traverseVisible((o) => { if (o instanceof THREE.Mesh) box.expandByObject(o, true); });
    const s = box.getSize(new THREE.Vector3());
    expect(scaleFault(id, { w: s.x, h: box.max.y, d: s.z }), ruleOf(id)!.why).toBeNull();
  });
});
