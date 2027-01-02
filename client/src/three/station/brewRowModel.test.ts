import { brewCards } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { brewOrder, brewPurpose, brewWarning, missingLine } from './brewRowModel.ts';

const cards = brewCards({ carrot: 3, turnip: 1 });

it('asks again after inspecting another drink or tapping a missing recipe', () => {
  const warning = brewWarning();
  const tap = () => warning.tap('root_ale', 'Last turnip');
  expect(tap()).toBe(true);
  expect(warning.preview('carrot_cider')).toBe(true);
  expect(tap()).toBe(true);
  warning.clear();
  expect(tap()).toBe(true);
  expect(tap()).toBe(false);
  expect(tap()).toBe(true);
});

it('compares brew uses and only names a customer after meeting them', () => {
  const seen = { 'regular:hob_wicket': { count: 1, firstSeenAt: 0 } };
  expect(brewPurpose('root_ale', {})).toBe('Quick refill');
  expect(brewPurpose('root_ale', seen)).toContain('Hob likes it fresh');
  expect(brewPurpose('pumpkin_stout', {})).toBe('Large batch');
  expect(brewPurpose('moonmilk_porter', {})).toBe('Special brew');
});

it('what you came for first, then the last brew (also when it is grey), then what the bag can brew', () => {
  const ids = brewOrder(cards, [undefined, 'sweetmead', 'root_ale', 'sweetmead']).map((c) => c.id);
  expect(ids.slice(0, 3)).toEqual(['sweetmead', 'root_ale', 'carrot_cider']);
  expect(new Set(ids).size).toBe(cards.length);
  expect(brewOrder(cards, []).map((c) => c.can).indexOf(true)).toBe(0);
});

it('a standing order does not move when the bag changes', () => {
  const before = brewOrder(cards, ['root_ale']).map((c) => c.id);
  expect(brewOrder(brewCards({}), before, false).map((c) => c.id)).toEqual(before);
});

it('says everything that is missing and where the first of it comes from', () => {
  const ale = cards.find((c) => c.id === 'root_ale')!;
  expect(missingLine(ale.inputs, (id) => `Get ${id}.`)).toBe('need 1 × turnip, 1 × potato. Get turnip.');
  expect(missingLine(ale.inputs, () => 'Seed stall.')).toBe('need 1 × turnip, 1 × potato. Seed stall.');
  expect(missingLine(cards.find((c) => c.id === 'carrot_cider')!.inputs)).toBe('');
});
