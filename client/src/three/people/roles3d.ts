// 3D NPC role outfits (docs/PLAN-CHARACTERS.md section 9). shared/data/npcRoles.json does not exist yet, so the fixed looks live
// here (3D only, pure data); they reuse the player's clothing ids plus the few role-only pieces in ROLE_ONLY.
import type { PaletteName } from '@pixel-hotel/shared';
import { ramp4, type Dye, type HeldId, type Look } from './look3d.ts';

/** 3D pieces that are not in clothing.json (NPC roles only, never in packs or the Avatar panel). */
export const ROLE_ONLY = { hair: ['tonsure'], top: ['monk_robe'], hat: ['kettle_helm', 'merchant_hat', 'circlet'] } as const;

interface RoleDef {
  name: string;
  skin: PaletteName;
  hair: PaletteName;
  hairStyle: string;
  top: string;
  topColor: PaletteName;
  bottoms: string;
  legs: PaletteName;
  shoes: PaletteName;
  hat?: string;
  /** VISITORS 23 DEC: the hat in this role's own colours (absent = the piece's own). */
  hatDye?: Dye;
  outer?: string;
  apron?: boolean;
  held?: HeldId;
}

export const ROLES: Record<string, RoleDef> = {
  cook: { name: 'Cook', skin: 'tan', hair: 'walnut', hairStyle: 'short', top: 'apron', topColor: 'cream', bottoms: 'trousers', legs: 'walnut', shoes: 'walnut', hat: 'cook_cap', held: 'ladle' },
  barkeep: { name: 'Barkeep', skin: 'skin', hair: 'rust', hairStyle: 'buzz', top: 'vest', topColor: 'crimson', bottoms: 'trousers', legs: 'dusk', shoes: 'outline', hat: 'tavern_keeper_hat', apron: true, held: 'mug' },
  waiter: { name: 'Waiter', skin: 'sand', hair: 'clay', hairStyle: 'braids', top: 'tunic', topColor: 'green', bottoms: 'skirt', legs: 'forest', shoes: 'walnut', apron: true, held: 'plate' },
  guard: { name: 'Guard', skin: 'oak', hair: 'night', hairStyle: 'short', top: 'long_sleeve', topColor: 'slate', bottoms: 'trousers', legs: 'dusk', shoes: 'outline', hat: 'kettle_helm', outer: 'tabard', held: 'sword' },
  knight: { name: 'Knight', skin: 'skin', hair: 'gold', hairStyle: 'short', top: 'long_sleeve', topColor: 'silver', bottoms: 'trousers', legs: 'slate', shoes: 'outline', hat: 'knight_helm', outer: 'cloak', held: 'sword' },
  bard: { name: 'Bard', skin: 'skin', hair: 'gold', hairStyle: 'long', top: 'vest', topColor: 'plum', bottoms: 'breeches', legs: 'orange', shoes: 'walnut', hat: 'feather_cap', hatDye: ['navy', 'sky', 'white'], held: 'lute' },
  merchant: { name: 'Merchant', skin: 'tan', hair: 'night', hairStyle: 'curly', top: 'tunic', topColor: 'plum', bottoms: 'baggy', legs: 'forest', shoes: 'walnut', hat: 'merchant_hat', outer: 'belt' },
  monk: { name: 'Monk', skin: 'skin', hair: 'oak', hairStyle: 'tonsure', top: 'monk_robe', topColor: 'walnut', bottoms: 'trousers', legs: 'walnut', shoes: 'oak' },
  farmer: { name: 'Farmer', skin: 'tan', hair: 'oak', hairStyle: 'short', top: 'long_sleeve', topColor: 'cream', bottoms: 'overalls', legs: 'navy', shoes: 'walnut', hat: 'straw_hat' },
  miner: { name: 'Miner', skin: 'oak', hair: 'walnut', hairStyle: 'buzz', top: 'jerkin', topColor: 'walnut', bottoms: 'trousers', legs: 'slate', shoes: 'outline', hat: 'miner_lamp_cap', held: 'pickaxe' },
  fisher: { name: 'Fisher', skin: 'sand', hair: 'silver', hairStyle: 'ponytail', top: 'hoodie', topColor: 'navy', bottoms: 'baggy', legs: 'pine', shoes: 'walnut', hat: 'fisher_hat', held: 'rod' },
  // CASTLE SQUARE sellers (docs/PLAN-CASTLE-SQUARE.md 1.2; existing pieces only in CS1).
  greengrocer: { name: 'Greengrocer', skin: 'tan', hair: 'rust', hairStyle: 'braids', top: 'long_sleeve', topColor: 'green', bottoms: 'skirt', legs: 'walnut', shoes: 'walnut', hat: 'straw_hat', hatDye: ['tan', 'sand', 'forest'], apron: true },
  carpenter: { name: 'Carpenter', skin: 'skin', hair: 'walnut', hairStyle: 'curly', top: 'jerkin', topColor: 'oak', bottoms: 'trousers', legs: 'slate', shoes: 'outline', hat: 'wool_cap', hatDye: ['forest', 'cream'], apron: true, outer: 'belt', held: 'axe' },
  cooper: { name: 'Cooper', skin: 'sand', hair: 'night', hairStyle: 'ponytail', top: 'vest', topColor: 'orange', bottoms: 'trousers', legs: 'walnut', shoes: 'walnut', apron: true },
  mason: { name: 'Mason', skin: 'oak', hair: 'silver', hairStyle: 'buzz', top: 'long_sleeve', topColor: 'steel', bottoms: 'baggy', legs: 'slate', shoes: 'outline', hat: 'wool_cap', hatDye: ['gold', 'cream'] },
  weaver: { name: 'Weaver', skin: 'cream', hair: 'gold', hairStyle: 'long', top: 'tunic', topColor: 'plum', bottoms: 'skirt', legs: 'orchid', shoes: 'walnut', hat: 'hood_coif' },
  smith: { name: 'Smith', skin: 'tan', hair: 'outline', hairStyle: 'short', top: 'jerkin', topColor: 'walnut', bottoms: 'trousers', legs: 'dusk', shoes: 'outline', apron: true, held: 'pickaxe' },
  curio: { name: 'Curio seller', skin: 'skin', hair: 'orchid', hairStyle: 'curly', top: 'vest', topColor: 'navy', bottoms: 'breeches', legs: 'gold', shoes: 'walnut', hat: 'feather_cap', hatDye: ['plum', 'orchid', 'butter'], outer: 'cloak' },
  parcels: { name: 'Parcel keeper', skin: 'sand', hair: 'clay', hairStyle: 'crown_braid', top: 'tunic', topColor: 'gold', bottoms: 'skirt', legs: 'walnut', shoes: 'walnut', apron: true },
  noble: { name: 'Noble', skin: 'cream', hair: 'gold', hairStyle: 'crown_braid', top: 'ember_robe', topColor: 'crimson', bottoms: 'moonweave', legs: 'plum', shoes: 'outline', hat: 'circlet', outer: 'cloak' },
};

/** The 3D look of a role. */
export function roleLook(id: string): Look {
  const r = ROLES[id];
  if (!r) throw new Error(`unknown NPC role ${id}`);
  const out: Look = { skin: ramp4(r.skin), hair: ramp4(r.hair), hairStyle: r.hairStyle, top: r.top, topColor: ramp4(r.topColor), bottoms: r.bottoms, legsColor: ramp4(r.legs), shoes: ramp4(r.shoes), apron: !!r.apron };
  if (r.hat) out.hat = r.hat;
  if (r.hatDye) out.hatDye = r.hatDye;
  if (r.outer) out.outer = r.outer;
  if (r.held) out.held = r.held;
  return out;
}
