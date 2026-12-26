// FREE-SLOT RECIPES (TC 7, docs/PLAN-TAVERN-DEEP.md slice 7): a template has one open slot ("any root", "any fruit",
// "any fish"); every template x family member is expanded here into a NORMAL dish (stable id `<template>_<member>`,
// the name and tinted icon come from the chosen item). So bag, stove, stash hatch, menu, Book and ledger work unchanged
// and cooking.ts needs no new state: picking the ingredient = picking that dish. Spliced crops (the splice-only crops are
// members) therefore reach the menu. Pure data rule, no state, no save change (only new item ids; ids are permanent).
// Fixed prices. A more valuable ingredient in the same recipe always adds at least one coin.

import slotData from '../data/slotRecipes.json';
import cropData from '../data/crops.json';
import fishData from '../data/fish.json';
import foodData from '../data/food.json';
import type { PaletteName } from './palette.ts';
import type { FoodType, FoodEffect } from './materials.ts';
import { SLOT_VALUE_SHARE } from './config/farm.ts';
import type { Rank } from './types.ts';

export type SlotFamilyId = 'root' | 'fruit' | 'fish';

export interface SlotFamily {
  id: SlotFamilyId;
  /** Player text for the open slot, e.g. "any root". */
  label: string;
  /** Crop or fish ids that may fill the slot. */
  members: readonly string[];
}

export interface SlotTemplate {
  id: string;
  family: SlotFamilyId;
  /** Name rule: "{x}" is the chosen item's name (lower case after the first word, kept capital at the start). */
  name: string;
  /** A member with its own dish name, where the rule would read like another dish ("Roast turnip" beside "Roasted turnip"). */
  names?: Record<string, string>;
  /** How many of the chosen item go in. */
  slotQty: number;
  /** Fixed extra inputs. */
  extra: Record<string, number>;
  effect: FoodEffect;
  baseValue: number;
  rank: Rank;
  cookMs: number;
  color: number;
  icon: { shape: 'bowl' | 'plate'; second: PaletteName };
}

interface Raw { families: Record<string, { label: string; members: string[] }>; templates: SlotTemplate[] }
const RAW = slotData as unknown as Raw;

export const SLOT_FAMILIES: SlotFamily[] = Object.entries(RAW.families).map(([id, f]) => ({ id: id as SlotFamilyId, label: f.label, members: f.members }));
export const SLOT_TEMPLATES: SlotTemplate[] = RAW.templates;

const ITEMS = new Map<string, { name: string; value: number; main: PaletteName }>();
for (const c of cropData as { id: string; name: string; baseValue: number; icon: { colors: PaletteName[] } }[]) ITEMS.set(c.id, { name: c.name, value: c.baseValue, main: c.icon.colors[0]! });
for (const f of fishData as { id: string; name: string; baseValue: number; icon: { colors: PaletteName[] } }[]) ITEMS.set(f.id, { name: f.name, value: f.baseValue, main: f.icon.colors[0]! });

export function slotFamily(id: SlotFamilyId): SlotFamily {
  const f = SLOT_FAMILIES.find((x) => x.id === id);
  if (!f) throw new Error(`unknown slot family ${id}`);
  return f;
}

/** The id of the dish a template makes with a chosen member. */
export function slotDishId(templateId: string, member: string): string {
  return `${templateId}_${member}`;
}

/** Apply the usual share, breaking rounding ties only between distinct ingredient values. */
export function slotDishValue(t: SlotTemplate, member: string): number {
  const fam = slotFamily(t.family);
  const values = [...new Set(fam.members.map(m => ITEMS.get(m)!.value))].sort((a, b) => a - b);
  const target = ITEMS.get(member)!.value;
  let premium = 0;
  for (const value of values.slice(1)) {
    if (value > target) break;
    premium = Math.max(premium + 1, Math.floor(SLOT_VALUE_SHARE * (value - values[0]!)));
  }
  return t.baseValue + premium;
}

/** The dish name: the template rule with the item's name (lower case unless it opens the name). */
export function slotDishName(t: SlotTemplate, member: string): string {
  const own = t.names?.[member];
  if (own) return own;
  const item = ITEMS.get(member)!.name;
  const lower = item.charAt(0).toLowerCase() + item.slice(1);
  const name = t.name.replace('{x}', t.name.startsWith('{x}') ? item : lower);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Every variant of every template as a normal FoodType (materials.ts appends them to food.json's dishes). */
export function expandSlotFoods(): FoodType[] {
  const out: FoodType[] = [];
  for (const t of SLOT_TEMPLATES) {
    for (const member of slotFamily(t.family).members) {
      out.push({
        id: slotDishId(t.id, member) as FoodType['id'],
        name: slotDishName(t, member),
        inputs: { [member]: t.slotQty, ...t.extra },
        effect: t.effect,
        baseValue: slotDishValue(t, member),
        color: t.color,
        icon: { shape: t.icon.shape, colors: [ITEMS.get(member)!.main, t.icon.second] },
        rank: t.rank,
        cookMs: t.cookMs,
      } as FoodType);
    }
  }
  return out;
}

/** The template and member of a dish id, or null for a normal dish. */
export function slotOfDish(dishId: string): { template: SlotTemplate; member: string } | null {
  for (const t of SLOT_TEMPLATES) {
    if (!dishId.startsWith(`${t.id}_`)) continue;
    const member = dishId.slice(t.id.length + 1);
    if (slotFamily(t.family).members.includes(member)) return { template: t, member };
  }
  return null;
}

/** What the player can put in a template's slot right now: members held in the bag (enough for one dish), best value first. */
export function slotChoices(materials: Partial<Record<string, number>>, t: SlotTemplate): string[] {
  return slotFamily(t.family).members
    .filter((m) => (materials[m] ?? 0) >= t.slotQty && Object.entries(t.extra).every(([id, n]) => (materials[id] ?? 0) >= n))
    .sort((a, b) => ITEMS.get(b)!.value - ITEMS.get(a)!.value);
}

const inputsKey = (inputs: Record<string, number>): string =>
  Object.entries(inputs)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, n]) => `${id}:${n}`)
    .join(',');
/** The inputs of every fixed food.json dish. */
const FIXED_INPUTS = new Set((foodData as unknown as { inputs: Record<string, number> }[]).map((f) => inputsKey(f.inputs)));

/**
 * RUN 3D-5 #16 (the stove showed "Roasted turnip" and "Roast turnip" side by side): a free-slot variant whose inputs are EXACTLY
 * those of a fixed dish is shadowed by it, so the cooking list leaves it out. The id stays a normal dish (bags, menus and saves that
 * hold one keep working); only the choice is not offered twice.
 */
export function slotShadowed(dishId: string): boolean {
  const s = slotOfDish(dishId);
  return s !== null && FIXED_INPUTS.has(inputsKey({ [s.member]: s.template.slotQty, ...s.template.extra }));
}

/** The menu-breadth family of a dish: all variants of one template count once (the plan's "one variant family counts once"). */
export function menuFamilyOf(dishId: string): string {
  return slotOfDish(dishId)?.template.id ?? dishId;
}
