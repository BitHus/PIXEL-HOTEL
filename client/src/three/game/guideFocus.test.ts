import { describe, expect, it } from 'vitest';
import { addToStash, BREW_STILL_LINE, collectCook, createRoom, createNewPlayer, GUIDE_END_GIVE_UP_MS, GUIDE_END_TRYNEXT_MS, GUIDE_V2_NEW, GUIDE_V2_STEPS, guideV2CurrentAside, replayGuideV2, startCook, tickGuideV2, tutorialCookSupplies } from '@pixel-hotel/shared';
import { DECORATE_AWAY, DECORATE_BUY, decorateHint, decorateLine } from './decorateTarget.ts';
import { FIRST_GUEST_WAIT_LINE, firstGuestHint } from './firstGuestWait.ts';
import { gardenInstruction, inHomeGarden, orderPrompt, guideEndStep, restockStep, orderLeads, asideLine, cropGrowingLine, cropReadyAt, turnipReadyAt, gardenStepsAside, goodsInHand, keptStep, stepStarted, BAG_WALL_LINE, type CookPhase, SERVE_FIRST_LINE, cellarReturn, cheerWord, cookGardenAction, cookGardenHint, cookNeedsGarden, cookLine, cookPhase, cookPress, cookTarget, guideCovered, guideTeaching, HANDS_ON_STEPS, turnipPrompt, LIST_ASIDE_LINE, listRow, panelMarkSelectors, recoverCookStep, SERVE_BEFORE_LEAVING_STEPS, SERVE_FIRST_HOLD_MS, serveBeforeLeaving, servableDrinkWaiting, servableOrderWaiting, serveFirstHeld, serveFirstNow } from './guideFocus.ts';

it('points back to sowing after the last crop was picked during Later', () => {
  expect(gardenInstruction('harvest_land', true)).toBe('plant_turnip');
  expect(gardenInstruction('harvest_land', false)).toBe('harvest_land');
  expect(gardenInstruction('punch', true)).toBe('punch');
});

it('keeps the garden route active in a wild world', () => {
  expect(inHomeGarden(true, true)).toBe(false);
  expect(inHomeGarden(true, false)).toBe(true);
  expect(inHomeGarden(false, false)).toBe(false);
});

describe('tutorial 10 Dec guide focus', () => {
  it('points upstairs only for work that needs the tavern', () => {
    const cellar = createRoom(1, 'cellar', 1, 1);
    expect(cellarReturn(cellar, 'pour')).toMatchObject({ kind: 'world', z: 0.5 });
    expect(cellarReturn(cellar, 'walk')).toBeNull();
    // 28 DEC: the garden door is upstairs too
    for (const id of ['land_walk', 'plant_turnip', 'punch', 'harvest_land']) expect(cellarReturn(cellar, id), id).toMatchObject({ kind: 'world' });
    expect(cellarReturn(createRoom(1, 'shop', 1, 1), 'pour')).toBeNull();
  });

  it('steps aside for a waiting learning order only in the tavern, only on the later tavern steps', () => {
    expect(serveFirstNow('brew', true, true)).toBe(true);
    expect(serveFirstNow('cook', true, true)).toBe(true);
    expect(serveFirstNow('pour', true, true)).toBe(false); // the pour step points at the card itself
    expect(serveFirstNow('walk', true, true)).toBe(false);
    expect(serveFirstNow('square', true, true)).toBe(false);
    expect(serveFirstNow('brew', false, true)).toBe(false);
    expect(serveFirstNow('brew', true, false)).toBe(false);
    expect(serveFirstNow(null, true, true)).toBe(false);
  });
  it('serve-first holds a moment after the last waiting card (no pill flicker)', () => {
    const a = serveFirstHeld(true, true, 1000, -Infinity);
    expect(a).toEqual({ on: true, lastAt: 1000 });
    expect(serveFirstHeld(true, false, 1000 + SERVE_FIRST_HOLD_MS - 1, a.lastAt).on).toBe(true);
    expect(serveFirstHeld(true, false, 1000 + SERVE_FIRST_HOLD_MS, a.lastAt).on).toBe(false);
    expect(serveFirstHeld(false, true, 1000, a.lastAt)).toEqual({ on: false, lastAt: -Infinity }); // a panel opened: at once
  });
  it('the cook step points at the serving hatch once a dish is in the bag', () => {
    const own = GUIDE_V2_STEPS.find((s) => s.id === 'cook')!.target;
    expect(cookTarget('cook', own, false)).toBe(own);
    expect(cookTarget('cook', own, true)).toMatchObject({ kind: 'building', object: 'serving_hatch' });
    expect(cookTarget('brew', own, true)).toBe(own);
    expect(cookTarget('cook', null, true)).toBeNull();
  });
  it('every shown tavern step after the first serve has a panel mark; lines stay at most 8 words', () => {
    for (const id of ['brew', 'collect_brew', 'load_tap', 'cook', 'decorate']) {
      expect(GUIDE_V2_STEPS.some((s) => s.id === id && s.available !== false && s.movedTo === undefined)).toBe(true);
      expect(panelMarkSelectors(id).length).toBeGreaterThan(0);
    }
    expect(panelMarkSelectors('walk')).toEqual([]);
    expect(panelMarkSelectors('decorate', '.x')).toContain('.x');
    for (const l of [SERVE_FIRST_LINE, BAG_WALL_LINE]) expect(l.split(/\s+/).length).toBeLessThanOrEqual(8);
  });
  it('cheer words vary step to step', () => {
    expect(cheerWord(1)).not.toBe(cheerWord(2));
    expect(cheerWord(-3)).toBe(cheerWord(0));
  });
});

describe('FH-B guide follows one cooked batch', () => {
  const marks = (phase: CookPhase) => panelMarkSelectors('cook', null, false, false, phase);
  it('only asks for another recipe at the start', () => {
    expect(marks('start')).toEqual(['.cooking-panel button.primary:not(:disabled)']);
    expect(marks('cooking')).toEqual([]);
    expect(marks('ready')).toEqual(['.cooking-panel .collect-btn:not(:disabled)', '.cooking-panel .panel-close']);
    expect(marks('stock')).toEqual(['.station-bag[data-station="stash"] .sb-item.fits', '.cooking-panel .panel-close']);
  });
  it('leaves a busy stove when another batch is ready, then follows Collect and Carry', () => {
    const batches = [{ stoveUid: 2, readyAt: 9000 }, { stoveUid: 3, readyAt: 5000 }];
    const phase = cookPhase(batches, 5000, false);
    expect(phase).toBe('ready');
    expect(cookPress(phase, true, false, true)?.line).toBe('Close this panel to find the ready stove');
    expect(cookPress(phase, false, false)).toBeNull();
    expect(cookPress(phase, true, false, false)?.line).toBe('Press Collect to take your dish');
    expect(cookPress(phase, true, true, true)?.line).toBe('Press the Carry button');
  });
  it('uses the live carry button even before the next bag poll and returns to the hatch after it fades', () => {
    expect(cookPress('ready', true, true)?.line).toBe('Press the Carry button');
    expect(cookPress('stock', false, true)?.line).toBe('Press the Carry button');
    expect(cookPress('ready', true, false)?.line).toBe('Press Collect to take your dish');
    expect(cookPress('stock', true, false)?.line).toBe('Close the stove, then tap the food counter');
    expect(cookPress('stock', false, false)).toBeNull();
    expect(cookPress(null, false, true)).toBeNull();
  });
});

it('guides a first plant through bag, seed and closing the drawer before marking any ground', () => {
  const full = { count: 3, open: false, held: false };
  expect(turnipPrompt(full, false, false)?.aim).toBe('bag');
  expect(turnipPrompt({ ...full, open: true }, false, false)?.aim).toBe('cell');
  expect(turnipPrompt({ ...full, open: true }, false, true)?.aim).toBe('search');
  expect(turnipPrompt({ ...full, open: true, held: true }, true, false)?.line).toBe('Tap the bag button to close your bag');
  expect(turnipPrompt({ ...full, held: true }, true, false)).toBeNull();
  expect(turnipPrompt(full, true, false)?.aim).toBe('slot');
  expect(turnipPrompt({ ...full, count: 0 }, false, false)?.aim).toBe('none');
});

describe('OW-2 the cook step says every press', () => {
  const now = 100_000;
  it('recovers a missed hatch confirmation after reload without repeating a completed lesson', () => {
    const fresh = createNewPlayer();
    const stove = fresh.items.find(i => i.typeId === 'stove')!.uid;
    const cooking = startCook(tutorialCookSupplies(fresh, 0) ?? fresh, stove, 'roasted_turnip', 1, 0)!;
    const bag = collectCook(cooking, stove, cooking.tavern.cooks[0]!.readyAt)!.state;
    const stocked = addToStash(bag, 'roasted_turnip', now)!.state;
    const guide = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
    expect(recoverCookStep(guide, bag.tavern.stash)).toBe(false);
    expect(cookPhase(stocked.tavern.cooks, now, !!stocked.player.materials.roasted_turnip)).toBe('start');
    expect(recoverCookStep(GUIDE_V2_NEW, stocked.tavern.stash)).toBe(false);
    expect(recoverCookStep(guide, stocked.tavern.stash)).toBe(true);
    const done = tickGuideV2(guide, 'dish_stocked').state;
    expect(done.done).toContain('cook');
    expect(recoverCookStep(done, stocked.tavern.stash)).toBe(false);
    const replay = tickGuideV2(replayGuideV2(done), 'walk').state;
    expect(recoverCookStep(replay, stocked.tavern.stash)).toBe(false);
  });
  it('uses the garden when a brew leaves seeds but no cookable dish', () => {
    const bag = { turnip_seed: 3 };
    expect(cookNeedsGarden(bag)).toBe(true);
    const growing = { seed: 'turnip_seed', readyAt: now + 1 };
    const ripe = { ...growing, readyAt: now };
    expect(cookGardenAction(0, [], now)).toBeNull();
    expect(cookGardenAction(1, [{ ...ripe, seed: 'dirt_seed' }, { ...ripe, with: 'dirt_seed' }], now)).toBe('plant');
    expect(cookGardenAction(0, [growing], now)).toBe('growing');
    expect(cookGardenAction(3, [growing], now)).toBe('growing');
    expect(cookGardenAction(0, [growing, ripe], now)).toBe('harvest');
    expect(cookGardenHint('start', 'growing', false, true)?.line).toContain('Wait');
    expect(cookGardenHint('start', 'harvest', false, true)?.line).toBe('Press Harvest on your ripe turnip');
    expect(cookNeedsGarden({ ...bag, turnip: 1 })).toBe(false);
    expect(cookGardenHint('start', 'plant', true, false)?.line).toContain('garden door');
    expect(cookGardenHint('start', 'plant', false, true)?.line).toBe('Tap dirt or grass to plant turnip seeds');
    expect(cookGardenHint('start', 'plant', false, false)).toBeNull();
    expect(cookGardenHint('start', null, true, false)).toBeNull();
    for (const phase of ['cooking', 'ready', 'stock', null] as const) {
      expect(cookGardenHint(phase, 'plant', true, false)).toBeNull();
    }
  });
  it('the phase follows the stove and the bag (state only: right again after a closed panel or a reload)', () => {
    expect(cookPhase([], now, false)).toBe('start');
    expect(cookPhase([{ readyAt: now + 5000 }], now, false)).toBe('cooking');
    expect(cookPhase([{ readyAt: now }], now, false)).toBe('ready');
    expect(cookPhase([{ readyAt: now + 9000 }, { readyAt: now - 1 }], now, false)).toBe('ready');
    // a dish in the bag goes out first, whatever the stove does
    expect(cookPhase([], now, true)).toBe('stock');
    expect(cookPhase([{ readyAt: now - 1 }], now, true)).toBe('stock');
  });
  it('every phase has a short plain line naming what to tap or that it waits', () => {
    const phases: CookPhase[] = ['start', 'cooking', 'ready', 'stock'];
    for (const p of phases) {
      const l = cookLine(p, [{ readyAt: now + 12_400 }], now);
      expect(l.line.split(/\s+/).length).toBeLessThanOrEqual(8);
    }
    expect(cookLine('start', [], now).line).toMatch(/stove.*Cook/);
    expect(cookLine('cooking', [{ readyAt: now + 12_400 }], now).line).toBe('It cooks by itself: ready in 13 s');
    expect(cookLine('cooking', [{ readyAt: now + 10 }], now).line).toContain('1 s'); // never "0 s" while still cooking
    expect(cookLine('ready', [], now).line).toMatch(/stove/);
    expect(cookLine('stock', [], now).line).toMatch(/food counter/);
  });
  it('the mark agrees with the line: stove until the dish is in the bag, then the hatch', () => {
    const own = GUIDE_V2_STEPS.find((s) => s.id === 'cook')!.target;
    for (const [cooks, dish] of [
      [[], false],
      [[{ readyAt: now + 1 }], false],
      [[{ readyAt: now - 1 }], false],
    ] as const) {
      expect(cookPhase(cooks, now, dish)).not.toBe('stock');
      expect(cookTarget('cook', own, dish)).toMatchObject({ object: 'stove' });
    }
    expect(cookTarget('cook', own, cookPhase([], now, true) === 'stock')).toMatchObject({ object: 'serving_hatch' });
  });
});

describe('T13B-5 the step list never calls a brewing barrel ready', () => {
  it('an aside step says it still brews and is later; the rest as before', () => {
    expect(listRow('Your ale is ready: tap the barrel', true, false, true)).toEqual({ text: LIST_ASIDE_LINE, status: 'later' });
    expect(listRow('Your ale is ready: tap the barrel', true, false, false)).toEqual({ text: 'Your ale is ready: tap the barrel', status: 'ready' });
    expect(listRow('Cook a dish', true, true, false).status).toBe('now');
    expect(listRow('Cook a dish', false, false, false).status).toBe('later');
    expect(LIST_ASIDE_LINE).toBe(BREW_STILL_LINE);
  });
});

describe('FIRST HOUR 18 DEC: the guide does not send the player out while a guest can be served', () => {
  const waiting = [{ phase: 'order', order: { item: 'root_ale' } }];
  it('a seated order whose drink is on a tap counts; an empty tap, another drink or no order does not', () => {
    expect(servableDrinkWaiting(waiting, [{ drink: 'root_ale', mugs: 3 }])).toBe(true);
    expect(servableDrinkWaiting(waiting, [{ drink: 'root_ale', mugs: 0 }])).toBe(false);
    expect(servableDrinkWaiting(waiting, [{ drink: 'honey_mead', mugs: 3 }])).toBe(false);
    expect(servableDrinkWaiting([{ phase: 'eat', order: { item: 'root_ale' } }], [{ drink: 'root_ale', mugs: 3 }])).toBe(false);
    expect(servableDrinkWaiting([{ phase: 'order', order: null }], [{ drink: 'root_ale', mugs: 3 }])).toBe(false);
  });
  it('only the steps that lead out of the tavern wait, and only inside the tavern', () => {
    expect(SERVE_BEFORE_LEAVING_STEPS).toContain('land_walk');
    expect(serveBeforeLeaving('land_walk', true, true)).toBe(true);
    expect(serveBeforeLeaving('land_walk', false, true)).toBe(false);
    expect(serveBeforeLeaving('land_walk', true, false)).toBe(false);
    expect(serveBeforeLeaving('pour', true, true)).toBe(false);
    expect(serveBeforeLeaving(null, true, true)).toBe(false);
  });
});

describe('18E-3 serve first only for an order that can be served now', () => {
  const guests = [{ phase: 'order', order: { item: 'root_ale' } }];
  it('a dry tap and an empty hatch do not count; a loaded tap or a stocked dish does', () => {
    expect(servableOrderWaiting(guests, [{ drink: 'root_ale', mugs: 0 }], [])).toBe(false);
    expect(servableOrderWaiting(guests, [{ drink: 'root_ale', mugs: 2 }], [])).toBe(true);
    const dish = [{ phase: 'order', order: { item: 'roasted_turnip' } }];
    expect(servableOrderWaiting(dish, [], [{ dish: 'roasted_turnip', plates: 0 }])).toBe(false);
    expect(servableOrderWaiting(dish, [], [{ dish: 'roasted_turnip', plates: 1 }])).toBe(true);
    expect(servableOrderWaiting([{ phase: 'walk', order: { item: 'root_ale' } }], [{ drink: 'root_ale', mugs: 2 }], [])).toBe(false);
  });
});

describe('guide audit 19 Dec: a dialog covers the guide', () => {
  const open = { panelOpen: false, menuOpen: false, cardShown: true, makerOpen: false, guideOn: true, docHidden: false, dialogOpen: false };
  it('runs the guide clocks only while the card can be seen', () => {
    expect(guideCovered(open)).toBe(false);
    // An item card or confirm sheet (.confirm-shade) hides the card by CSS (visibility), so its layout box stays: the dialog flag counts.
    expect(guideCovered({ ...open, dialogOpen: true })).toBe(true);
    expect(guideCovered({ ...open, panelOpen: true })).toBe(true);
    expect(guideCovered({ ...open, cardShown: false })).toBe(true);
    expect(guideCovered({ ...open, guideOn: false })).toBe(true);
  });
});

describe('FIRST MINUTES 20 DEC: one clear sentence, one lesson at a time', () => {
  /** A short full sentence that starts with what to do (an imperative verb) or says it waits, at most 8 words. */
  const VERB = /^(Tap|Press|Walk|Twist|Punch|Right-drag|Drag|Wait|Go|Open|Close|Clear|Buy|Take|Serve|Cook|Put|Done|It cooks|Your ale)\b/;
  const lines = (): string[] => {
    const shown = GUIDE_V2_STEPS.filter((s) => s.available !== false && s.movedTo === undefined && !['enter_tavern'].includes(s.id));
    const now = 1000;
    const bag = { count: 3, open: false, held: false };
    return [
      ...shown.map((s) => s.text),
      SERVE_FIRST_LINE, BAG_WALL_LINE, FIRST_GUEST_WAIT_LINE, DECORATE_AWAY.line, DECORATE_BUY.line,
      ...(['aim', 'aim_free', 'place', 'bag', 'leave_build'] as const).map((p) => decorateLine(p)?.line ?? ''),
      ...(['start', 'cooking', 'ready', 'stock'] as const).map((p) => cookLine(p, [{ readyAt: now + 5000 }], now).line),
      ...[cookPress('ready', true, true), cookPress('stock', true, false), cookPress('ready', true, false, true), cookPress('ready', true, false)].map((l) => l?.line ?? ''),
      ...(['plant', 'growing', 'harvest'] as const).map((a) => cookGardenHint('start', a, false, true)?.line ?? ''),
      cookGardenHint('start', 'plant', true, false)?.line ?? '',
      ...[turnipPrompt(bag, false, false), turnipPrompt(bag, true, false), turnipPrompt({ ...bag, open: true }, false, false), turnipPrompt({ ...bag, open: true }, false, true), turnipPrompt({ ...bag, open: true, held: true }, false, false), turnipPrompt({ ...bag, count: 0 }, false, false)].map((l) => l?.line ?? ''),
      firstGuestHint('pour', true, { open: false, guests: [], tray: [], renown: { renown: 0 } })?.line ?? '',
    ];
  };
  it('every guide line is a sentence of at most 8 words that starts with what to do', () => {
    for (const l of lines()) {
      expect(l, l).not.toBe('');
      expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(8);
      expect(l.split(/\s+/).length, l).toBeGreaterThanOrEqual(4);
      expect(l, l).toMatch(VERB);
    }
  });
  it('the land and harvest lines name the real buttons, never a vague "harvest a crop"', () => {
    const t = (id: string) => GUIDE_V2_STEPS.find((s) => s.id === id)!.text;
    expect(t('harvest_land')).toMatch(/Harvest/);
    expect(t('punch')).toMatch(/Punch/);
    expect(cookGardenHint('start', 'harvest', false, true)?.line).toMatch(/Harvest/);
    expect(t('land_walk')).toMatch(/garden door/);
    expect(t('brew')).toMatch(/barrel.*root ale/);
    expect(t('load_tap')).toMatch(/ale.*beer tap/);
  });
  it('teaching (chatter waits) only while a hands-on step can be done here and now', () => {
    const base = { on: true, stepId: 'brew', canDoNow: true, waiting: false, travelling: false, serving: false };
    expect(guideTeaching(base)).toBe(true);
    expect(guideTeaching({ ...base, on: false })).toBe(false);
    expect(guideTeaching({ ...base, waiting: true })).toBe(false);
    expect(guideTeaching({ ...base, travelling: true })).toBe(false);
    expect(guideTeaching({ ...base, canDoNow: false })).toBe(false);
    expect(guideTeaching({ ...base, stepId: 'quests' })).toBe(false);
    expect(guideTeaching({ ...base, stepId: null, serving: true })).toBe(true);
    for (const id of HANDS_ON_STEPS) expect(GUIDE_V2_STEPS.some((s) => s.id === id), id).toBe(true);
  });
});

describe('FIRST HOUR 23 DEC: a growing crop and a started step', () => {
  const at = (...done: string[]) => ({ ...GUIDE_V2_NEW, done });
  const start = ['walk', 'turn', 'light_hearth', 'pour', 'brew'];
  const grown = [...start, 'land_walk', 'plant_turnip', 'punch'];
  it('the harvest waits for the first grown crop and another step leads meanwhile', () => {
    expect(cropReadyAt([])).toBeNull();
    expect(cropReadyAt([{ readyAt: 90 }, { readyAt: 40 }])).toBe(40);
    const aside = gardenStepsAside(at(...grown), true, false);
    expect(aside).toEqual(['harvest_land']);
    expect(guideV2CurrentAside(at(...grown), [...aside, 'collect_brew'])?.id).toBe('decorate'); // 27 Dec: the chair before the cooking
    // no turnips to cook with either: the decorating leads
    const both = gardenStepsAside(at(...grown), true, true);
    expect(guideV2CurrentAside(at(...grown), [...both, 'collect_brew'])?.id).toBe('decorate');
    expect(gardenStepsAside(at(...grown), false, false)).toEqual([]);
    expect(asideLine('harvest_land')).toMatch(/growing/);
    expect(cropGrowingLine('1:20')).toContain('1:20');
  });
  it('28 DEC: the cooking counts down to the turnips, not to another crop that is grown sooner', () => {
    const crops = [{ seed: 'potato_seed', readyAt: 40 }, { seed: 'turnip_seed', with: 'potato_seed', readyAt: 50 }, { seed: 'turnip_seed', readyAt: 90 }, { seed: 'turnip_seed', readyAt: 120 }];
    expect(turnipReadyAt(crops)).toBe(90);
    expect(turnipReadyAt(crops.slice(0, 2))).toBeNull();
    expect(cropReadyAt(crops)).toBe(40); // any grown plant ticks the harvest
  });
  it('keeps the cooking on the card when the ale turns ready, until the dish is out', () => {
    const s = at(...grown, 'harvest_land');
    const here = { inTavern: true, cookPhase: 'start' as const, decorating: false };
    expect(guideV2CurrentAside(s, [])?.id).toBe('collect_brew');
    expect(keptStep(s, 'cook', [], stepStarted('cook', here))).toBe('cook');
    expect(keptStep({ ...s, done: [...s.done, 'cook'] }, 'cook', [], true)).toBeNull();
    expect(keptStep(s, 'cook', ['cook'], true)).toBeNull();
    expect(stepStarted('cook', { ...here, inTavern: false })).toBe(false);
    expect(stepStarted('decorate', here)).toBe(false);
    expect(stepStarted('square', here)).toBe(false);
  });
  it('27 DEC: the end of the guide lets the player look round, waits for a quiet moment, and never drops the way in', () => {
    expect(guideEndStep(GUIDE_END_TRYNEXT_MS - 1, false)).toBe('wait');
    expect(guideEndStep(GUIDE_END_TRYNEXT_MS, false)).toBe('open');
    expect(guideEndStep(GUIDE_END_TRYNEXT_MS, true)).toBe('wait');
    expect(guideEndStep(GUIDE_END_GIVE_UP_MS, true)).toBe('toast');
    expect(guideEndStep(GUIDE_END_GIVE_UP_MS, false)).toBe('open');
  });
  it('a finished dish or mugs in hand go before a waiting order', () => {
    expect(goodsInHand('cook', 'stock')).toBe(true);
    expect(goodsInHand('cook', 'cooking')).toBe(false);
    expect(goodsInHand('load_tap', null)).toBe(true);
  });
});

describe('orderLeads (ONE VOICE)', () => {
  const base = { inTavern: true, learnCard: true, servable: true, inHand: false, busy: false };
  it('only for a card the player can fill now, in the tavern, with nothing else going on', () => {
    expect(orderLeads(base)).toBe(true);
    expect(orderLeads({ ...base, servable: false })).toBe(false);
    expect(orderLeads({ ...base, servable: false, inHand: true })).toBe(true);
    for (const off of [{ inTavern: false }, { learnCard: false }, { busy: true }]) expect(orderLeads({ ...base, ...off })).toBe(false);
  });
});

describe('restockStep (speeltest 25 Dec: dry taps, seven ales in the bag, the guide sent the player to the garden)', () => {
  const dry = { inTavern: true, brewed: true, taps: [{ mugs: 0 }], drinkInBag: true, brewReady: false, busy: false };
  it('dry taps: the ale in the bag goes to the tap, else a finished brew is fetched', () => {
    expect(restockStep(dry)).toBe('load_tap');
    // 27 Dec: the first ale from the barrel goes to the tap at once, also with mugs still on another tap.
    expect(restockStep({ ...dry, taps: [{ mugs: 2 }], lesson: true })).toBe('load_tap');
    expect(restockStep({ ...dry, taps: [{ mugs: 2 }] })).toBeNull();
    expect(restockStep({ ...dry, busy: true, lesson: true })).toBeNull();
    expect(restockStep({ ...dry, taps: [] })).toBe('load_tap');
    expect(restockStep({ ...dry, drinkInBag: false, brewReady: true })).toBe('collect_brew');
  });
  it('steps aside with a mug left, nothing to load, hands full, elsewhere, or before the first brew', () => {
    expect(restockStep({ ...dry, taps: [{ mugs: 1 }] })).toBeNull();
    expect(restockStep({ ...dry, drinkInBag: false })).toBeNull();
    expect(restockStep({ ...dry, busy: true })).toBeNull();
    expect(restockStep({ ...dry, inTavern: false })).toBeNull();
    expect(restockStep({ ...dry, brewed: false })).toBeNull();
    expect(restockStep({ ...dry, taps: null })).toBeNull();
  });
});

it('matches the order and carry setting without sending a ready mug back to the tap', () => {
  expect(orderPrompt(true, 'guess', false).line).toContain('guess');
  expect(orderPrompt(true, 'refill', false).line).toContain('refill');
  expect(orderPrompt(false, 'waiting', false).line).toMatch(/Tap.*food/);
  expect(orderPrompt(true, 'waiting', false).hint).toContain('Tap the card');
  expect(orderPrompt(true, 'waiting', true).hint).toContain('One-tap carry');
  expect(orderPrompt(true, 'ready', true).line).toMatch(/Tap.*serve/);
  expect(decorateHint('bag', true)).toContain('Place');
  for (const phase of ['bag', 'leave_build', 'aim', 'aim_free', 'place'] as const)
    expect(decorateHint(phase, true)).not.toMatch(/buy/i);
});
