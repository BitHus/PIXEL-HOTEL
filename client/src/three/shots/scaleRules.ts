// What a thing measures beside the doll (1.3 cells high, chin at about 1.08). From the size table in the team's MAAKGIDS; dev and tests only.
// Sizes in cells. A new big thing = one line here; `npm run scale-sheet` colours its name green or red.
export interface Size { w: number; h: number; d: number }
type Range = readonly [number, number];
export interface ScaleRule { h?: Range; w?: Range; d?: Range; why: string }

const RULES: Readonly<Record<string, ScaleRule>> = {
  brewing_barrel: { h: [1.45, 1.8], w: [0.95, 1.15], why: 'tub: a whole cell wide, rim at the chin, lid and airlock to 1.6' },
  cellar_cask: { h: [1.25, 1.45], w: [0.95, 1.1], why: 'cask: past the chin, to the eyes' },
  keg_rack: { h: [1.9, 2.5], w: [1.9, 2.1], why: 'three big casks on two cells' },
  brick_oven: { h: [1.4, 2.4], why: 'oven: a little higher than the doll' },
  stove: { h: [1.2, 1.9], why: 'range: hot plate at the chest' },
  great_hearth: { h: [2.5, 2.7], w: [2.9, 3], d: [0.9, 1], why: 'great hearth: three cells wide (2.3 dolls), two dolls high' },
  bakehouse_oven: { h: [1.7, 1.8], w: [1.7, 2], d: [1.6, 2], why: 'bread oven: two cells wide, a third higher than the doll' },
  bakehouse_trough: { h: [0.85, 1.05], w: [1.6, 2], d: [0.7, 1], why: 'dough trough: its rim at the chest, for two arms deep in the dough' },
  armoury_gargoyle: { h: [0.85, 0.98], why: 'gargoyle: up to the shoulder' },
  alchemy_cauldron: { h: [0.7, 0.85], w: [0.9, 1], why: 'cauldron: a whole cell wide, rim at the belt' },
  parlour_high_seat: { h: [2.05, 2.35], w: [1.6, 1.8], d: [1.6, 1.8], why: 'high seat: a step, a seat and a small roof, under two dolls high' },
  parlour_candelabrum: { h: [1.45, 1.75], why: 'standing light: a little higher than the doll' },
  smithy_forge: { h: [1.65, 1.85], w: [1.5, 1.7], why: 'brick forge: two cells, a third higher than the doll, its fire at the belt' },
  smithy_grindstone: { h: [0.85, 1], w: [0.9, 1], why: 'grindstone: the crank at the hand' },
  sea_ship: { h: [0.95, 1.05], why: 'model ship: up to the chin' },
  lamps_post: { h: [1.65, 1.85], why: 'lamp post: you can walk up to its light' },
  ruin_knight: { h: [1.35, 1.5], why: 'stone knight: a little higher than the doll, without his head' },
  bed: { d: [1.9, 3.1], why: 'bed: the doll fits in it' },
};
export const ruleOf = (id: string): ScaleRule | undefined => RULES[id];
export const SCALE_RULE_IDS = Object.keys(RULES);

/** What is wrong with a size, or null. */
export function scaleFault(id: string, s: Size): string | null {
  const r = RULES[id];
  if (!r) return null;
  const out = (['h', 'w', 'd'] as const).filter((k) => r[k] && (s[k] < r[k][0] - 0.005 || s[k] > r[k][1] + 0.005));
  return out.length ? out.map((k) => `${k} ${s[k].toFixed(2)}, hoort ${r[k]![0]} tot ${r[k]![1]}`).join('; ') : null;
}
