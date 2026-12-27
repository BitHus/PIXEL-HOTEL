// ICON AUDIT 4 DEC: whole-model bake items (BakeItem.obj = '<kind>:<id>'), built in their own files and posed like 'stand' by fx/iconBake.ts.
import * as THREE from 'three';
import { huntersTableCraft } from '../models/preciousCraft.ts';
import { dishModel } from './dishCharms3d.ts';
import { seedPodModel } from './seedPodCharms3d.ts';
import { garmentModel } from './garmentCharms3d.ts';
import { showcaseIconModel } from './showcaseCharm3d.ts';
import { carrierIconModel } from './surpriseModels3d.ts';

const KINDS: Readonly<Record<string, (id: string) => THREE.Group | null>> = {
  dish: dishModel,
  seed: seedPodModel,
  wear: garmentModel,
  plaque: showcaseIconModel, // ICON AUDIT R5: a showcase piece with a thing on it (the model stays empty)
  short: () => { const g = new THREE.Group(); huntersTableCraft(g, true); g.rotation.y = 0.72; const o = new THREE.Group(); o.add(g); return o; }, // 27 Dec: a three cell table, shorter for its picture
  surprise: carrierIconModel, // SURPRISE LADDER V0: 'surprise:<carrier>:<tier>'
};

/** The model of an 'obj' bake item, or null for an unknown kind / id. */
export function objectModel(key: string): THREE.Group | null {
  const i = key.indexOf(':');
  const make = KINDS[key.slice(0, i)];
  return make ? make(key.slice(i + 1)) : null;
}
