// D24. A static, one-cell coat rack for a validated local outfit. The caller owns the
// display selection and checks ownership. No avatar, gameplay, storage or wardrobe writes.
import * as THREE from 'three';
import type { AvatarLook } from '@pixel-hotel/shared';
import { fixedColors, lookOf } from './look3d.ts';
import { BlockyBuilder } from './blocky/builder.ts';
import { buildHands } from './blocky/body.ts';
import { BOTTOMS, buildShoes, OUTER, TOPS } from './blocky/clothes.ts';
import { FLOOR_ROBES } from './blocky/figure.ts';
import { HATS } from './blocky/hats.ts';
import { HEAD_BOTTOM } from './blocky/proportions.ts';
import { buildNewSlots, SHOES } from './blocky/slots.ts';

// One shared material. The room batch accepts a single material and retains vertex colours.
const woodAndCloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });

/** Same origin as furnitureModel('coat_rack', 32, 32). Facing and placement belong to RoomView3d. */
export function outfitDummy3d(outfit: AvatarLook): THREE.Group {
  const look = lookOf(outfit);
  look.skin = ['butter', 'oak', 'walnut', 'outline'];
  const f = new BlockyBuilder();
  const p = f.P;
  // A turned post, dark plinth and brass inset keep the display distinct from a guest at a distance.
  f.span('root', 0.78, -0.4, -0.31, 0.65, 'walnut', 0, 0, { r: 0.08, flat: true });
  f.span('root', 0.66, -0.31, -0.25, 0.54, 'oak', 0, 0, { r: 0.05, flat: true });
  f.span('root', 0.18, -0.25, -0.06, 0.18, 'walnut', 0, 0, { r: 0.07, flat: true });
  f.span('root', 0.23, -0.19, -0.14, 0.23, 'gold', 0, 0, { r: 0.08, flat: true });
  f.span('root', 0.62, -0.075, 0, 0.44, 'oak', 0, 0, { r: 0.045, flat: true });
  f.box('root', 0.24, 0.054, 0.016, 'gold', 0, -0.355, 0.327, { s: 0 });

  // Plain wooden head at the same height as the hat and spectacles in the wardrobe.
  const crown = HEAD_BOTTOM + p.headH;
  f.span('head', p.headW, HEAD_BOTTOM, crown, p.headD, 'oak', 0, 0, { r: p.headR, top: p.headR * 1.05, bot: p.headR * 0.85, s: 2 });
  if (!look.hat) {
    f.span('head', 0.14, crown - 0.01, crown + 0.05, 0.14, 'walnut', 0, 0, { r: 0.05, flat: true });
    f.ball('head', 0.07, 'gold', 0, crown + 0.08, 0);
  }
  buildHands(f, look);
  if (look.shoesStyle && SHOES[look.shoesStyle]) SHOES[look.shoesStyle]!(f, ...fixedColors(look.shoesStyle, ['walnut', 'tan']));
  else buildShoes(f, look);
  (FLOOR_ROBES.has(look.top) ? BOTTOMS.trousers : BOTTOMS[look.bottoms])?.(f, look);
  TOPS[look.top]?.(f, look);
  const hat = look.hat && HATS[look.hat];
  if (hat && look.hat) hat.build(f, ...fixedColors(look.hat, hat.fallback));
  if (look.outer) OUTER[look.outer]?.(f, ...fixedColors(look.outer, ['walnut', 'gold']));
  buildNewSlots(f, look, id => fixedColors(id, ['walnut', 'gold']));

  // Bake at rest. The rack has no skeleton or live effect clock. Transient glints would
  // otherwise become floating white triangles on the stationary model.
  for (let i = f.pieces.length - 1; i >= 0; i--) {
    if (f.pieces[i]!.kind === 'spark') f.pieces.splice(i, 1);
  }
  const { geo } = f.bake();
  geo.deleteAttribute('skinIndex');
  geo.deleteAttribute('skinWeight');
  geo.deleteAttribute('detail'); // a detailed doll's pattern layers: the rack has its own plain material
  geo.clearGroups();
  geo.translate(0, 0.4, 0);
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  // A wide hat, held accessory or open wings must not take over a neighbouring tile's hit area.
  const radius = Math.max(-min.x, max.x, -min.z, max.z);
  const scale = Math.min(1.24, 0.49 / radius, 2.85 / max.y);
  geo.scale(scale, scale, scale);
  const mesh = new THREE.Mesh(geo, woodAndCloth);
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'outfit-dummy';
  group.userData.typeId = 'coat_rack';
  group.add(mesh);
  // Only this instance owns the baked geometry. The material and builder templates are shared.
  group.addEventListener('removed', () => geo.dispose());
  return group;
}
