import { describe, expect, it } from 'vitest';
import { CASTLE_SQUARE_ENABLED } from './config.ts';
import { currentStep as guideV2Current, GUIDE_V2_NEW, GUIDE_V2_STEPS, guideV2Step, skipTurnStep, tickGuideV2 } from './guideV2.ts';
import { isShown } from './guideV2.ts';
import { BUILD_CELL } from './config.ts';
import { goodsPrice, onSquareTavernDoor, stallOfItem } from './square.ts';
import { festivalStallFront, festivalStallRect, SQUARE_FESTIVALS } from './squareFestival.ts';
import {
  SEED_STALL_TARGET, TOWN_SEED_LINE, townSeedTrip, townStepDone, doorstepTapWins, isFrontDoorTarget, isLandStep, TOWN_DOOR_AWAY_LINE, LAND_DOOR_LINE, LAND_DOOR_TARGET, LAND_PARK_LINE, SQUARE_TAVERN_DOOR_TARGET, SQUARE_TRAVEL, squareGuide, squareGuideTarget, squarePointerAt, squareTavernDoorSpot, startsOnSquare, travelGuide, validateSquareTravel, WORLDS_TARGET,
} from './squareStart.ts';

describe('START IN THE TOWN (square start)', () => {
  it('an older save that has served a guest opens on the square, only while the square is on; the bar trial keeps the bar', () => {
    expect(startsOnSquare(null, true)).toBe(true); // an older save opens on the square too (owner 3 Dec late)
    expect(startsOnSquare(null, true, true)).toBe(true);
    expect(startsOnSquare(null, false, true)).toBe(false);
    expect(startsOnSquare('bar', true)).toBe(false); // the bar trial keeps the bar
  });

  it('CR2: a NEW game, or a save that never served a guest, opens INSIDE the tavern (nobody gets lost on the way)', () => {
    expect(startsOnSquare('classic', true)).toBe(false);
    expect(startsOnSquare('classic', true, false)).toBe(false);
    expect(startsOnSquare(null, true, false)).toBe(false); // reloaded before the first serve
    expect(startsOnSquare('classic', false)).toBe(false);
  });

  it('a reload during a mine or crypt run does not enter the square under it', () => {
    expect(startsOnSquare(null, true, true, true)).toBe(false);
    expect(startsOnSquare(null, true, true, false)).toBe(true);
  });

  it('the walk step and HUD buttons stay as they are on the square', () => {
    expect(squareGuideTarget({ kind: 'cell', where: 'near_avatar' }, false)).toEqual({ target: { kind: 'cell', where: 'near_avatar' }, pin: null });
    expect(squareGuideTarget({ kind: 'hudButton', button: 'menu' }, false).target).toEqual({ kind: 'hudButton', button: 'menu' });
  });

  it('F7: tavern steps point at the tavern DOOR in the town (and its pin); land steps at Worlds + the land pin; the water at the lake', () => {
    expect(squareGuideTarget({ kind: 'building', building: 'tavern', object: 'tap_stand' }, false)).toEqual({ target: SQUARE_TAVERN_DOOR_TARGET, pin: 'tavern' });
    expect(squareGuideTarget({ kind: 'block', block: 'dirt' }, false)).toEqual({ target: WORLDS_TARGET, pin: 'realm' });
    expect(squareGuideTarget({ kind: 'block', block: 'dirt' }, true)).toEqual({ target: SQUARE_TAVERN_DOOR_TARGET, pin: 'tavern' }); // one world: the land is behind the tavern
    expect(squareGuideTarget({ kind: 'cell', where: 'water_edge' }, false).pin).toBe('lakeside');
    expect(squareGuideTarget({ kind: 'plot', plot: 'tavern_front' }, false).pin).toBe('realm');
  });

  it('every guide step has a target the square can show (a HUD button, the walk cell or the tavern door): no dead end, also in one-world mode', () => {
    for (const oneWorld of [false, true]) {
      for (const st of GUIDE_V2_STEPS) {
        const { target: t, pin } = squareGuideTarget(st.target, oneWorld);
        const ok = t.kind === 'hudButton' || (t.kind === 'cell' && (t.where === 'near_avatar' || t === SQUARE_TAVERN_DOOR_TARGET));
        if (t === SQUARE_TAVERN_DOOR_TARGET) expect(pin, st.id).toBe('tavern');
        expect(ok, st.id).toBe(true);
        // a step sent to the Worlds button always names the pin to tap there; one-world mode never needs the realm pin
        // (the front door step has the Seed Barrow there: townSeedTrip)
        if (t === WORLDS_TARGET && !isFrontDoorTarget(st.target)) expect(pin, st.id).not.toBeNull();
        if (oneWorld) expect(pin, st.id).not.toBe('realm');
      }
    }
  });

  it('F7a: the squareTravel data is valid (one line per pin, short texts) and a bad file is caught', () => {
    expect(validateSquareTravel(SQUARE_TRAVEL)).toEqual([]);
    expect(validateSquareTravel(null)).not.toEqual([]);
    expect(validateSquareTravel({ tavern: { text: 'one two three four five six seven eight nine', hint: 'x' } }).length).toBeGreaterThan(0);
  });

  it('F7: a fresh save after the first walk, standing on the square, is led to the tavern door (no "Hold to pour")', () => {
    // TURN STEP (13 Dec): on the square (away from the tavern) the turn step gives way at once (turnStepLapses away).
    const afterWalk = skipTurnStep(tickGuideV2(GUIDE_V2_NEW, 'walk').state);
    const step = guideV2Current(afterWalk);
    expect(step?.id).toBe('light_hearth'); // STORY 23 DEC: a tavern step too: its own line is useless on the square
    const g = squareGuide(step, true, false);
    expect(g).toEqual({ target: SQUARE_TAVERN_DOOR_TARGET, pin: 'tavern', line: SQUARE_TRAVEL.tavern });
    expect(g?.line?.text).toMatch(/door/);
    expect(g?.line?.text).not.toMatch(/pour/i);
    expect(g?.line?.hint).toMatch(/Your tavern/); // the town map's way there is named too
    // the pointer: the door's own world mark (no HUD glow), the pin once the town map or Travel map is open, nothing over another panel
    expect(squarePointerAt(g, null)).toBe('door');
    expect(squarePointerAt(g, 'travel')).toBe('pin');
    expect(squarePointerAt(g, 'townMap')).toBe('leave');
    expect(squarePointerAt(g, 'bag')).toBeNull();
    // in the tavern (not on the square) the step is as it was
    expect(squareGuide(step, false, false)).toBeNull();
  });

  it('F7a: the first forced walk step stays on the square (its own mark, no pointer); land and lake steps name their pin', () => {
    const walk = guideV2Current(GUIDE_V2_NEW);
    expect(walk?.id).toBe('walk');
    const g = squareGuide(walk, true, false);
    expect(g).toEqual({ target: walk?.target, pin: null, line: null });
    expect(squarePointerAt(g, null)).toBeNull();
    expect(squareGuide(guideV2Step('fishing') ?? null, true, false)?.line).toEqual(SQUARE_TRAVEL.lakeside);
    expect(squareGuide(guideV2Step('stone_seed') ?? null, true, false)?.line).toEqual(SQUARE_TRAVEL.realm);
    expect(squareGuide(guideV2Step('stone_seed') ?? null, true, true)?.line).toEqual(SQUARE_TRAVEL.tavern); // one world: the land is behind the tavern
    expect(squareGuide(null, true, false)).toBeNull();
  });

  it('F7a: every step the guide can pick on the square either works there or names a pin, a line and the Worlds pointer', () => {
    for (const st of GUIDE_V2_STEPS) {
      const g = squareGuide(st, true, false)!;
      if (g.pin === null) expect(g.line, st.id).toBeNull();
      else {
        expect(g.line, st.id).not.toBeNull();
        expect(squarePointerAt(g, null), st.id).toBe(g.pin === 'tavern' ? 'door' : 'worlds');
      }
    }
  });

  it('F7: the door mark stands ON the tavern door: walking where it points opens the tavern, and inside the step is its own again', () => {
    const spot = squareTavernDoorSpot();
    expect(onSquareTavernDoor({ x: spot.x * BUILD_CELL, y: spot.z * BUILD_CELL })).toBe(true);
    // entering = no longer on the square: the travel line and the door mark are gone, the pour step shows its own line and target
    const pour = guideV2Step('pour')!;
    expect(travelGuide(pour, { onSquare: true, inRealm: false }, false)?.target).toBe(SQUARE_TAVERN_DOOR_TARGET);
    expect(travelGuide(pour, { onSquare: false, inRealm: false }, false)).toBeNull();
  });

  it('W8: the land chapter steps are land steps; on the square each names the land pin (one world: the tavern pin)', () => {
    const chapter = ['land_walk', 'plant_turnip', 'punch', 'pickup_place', 'first_seed', 'plant_dirt', 'harvest_land'];
    for (const id of chapter) {
      const st = guideV2Step(id)!;
      expect(isLandStep(st), id).toBe(true);
      expect(squareGuide(st, true, false), id).toEqual({ target: WORLDS_TARGET, pin: 'realm', line: SQUARE_TRAVEL.realm });
      expect(squareGuide(st, true, true), id).toEqual({ target: SQUARE_TAVERN_DOOR_TARGET, pin: 'tavern', line: SQUARE_TRAVEL.tavern });
    }
    // FH-B LAND CHAPTER: the shown land steps fill the brew wait
    expect(GUIDE_V2_STEPS.filter((s) => isShown(s) && isLandStep(s)).map((s) => s.id)).toEqual(['land_walk', 'plant_turnip', 'punch', 'harvest_land']);
    for (const id of ['walk', 'pour', 'brew', 'cook', 'fishing', 'crypt', 'quests']) expect(isLandStep(guideV2Step(id)!), id).toBe(false);
  });

  it('W8 travelGuide: on the square it is squareGuide, for every step', () => {
    for (const oneWorld of [false, true]) for (const st of GUIDE_V2_STEPS) expect(travelGuide(st, { onSquare: true, inRealm: false }, oneWorld), st.id).toEqual(squareGuide(st, true, oneWorld));
    expect(travelGuide(null, { onSquare: true, inRealm: false }, false)).toBeNull();
  });

  it('W8 travelGuide: indoors a land step points at Worlds and the Your land pin, with the travel line and the pointer', () => {
    const indoors = { onSquare: false, inRealm: false };
    for (const st of GUIDE_V2_STEPS.filter(isLandStep)) {
      const g = travelGuide(st, indoors, false);
      expect(g, st.id).toEqual({ target: WORLDS_TARGET, pin: 'realm', line: SQUARE_TRAVEL.realm });
      expect(squarePointerAt(g, null), st.id).toBe('worlds');
      expect(squarePointerAt(g, 'travel'), st.id).toBe('pin');
      expect(squarePointerAt(g, 'bag'), st.id).toBeNull();
    }
    expect(SQUARE_TRAVEL.realm.text).toMatch(/your land/);
  });

  it('W8 travelGuide: on the land a land step is as it is; a step that is not a land step is never re-pointed off the square', () => {
    for (const st of GUIDE_V2_STEPS.filter((s) => !isFrontDoorTarget(s.target))) {
      expect(travelGuide(st, { onSquare: false, inRealm: true }, false), st.id).toBeNull();
      expect(travelGuide(st, { onSquare: false, inRealm: true }, true), st.id).toBeNull();
      if (!isLandStep(st)) expect(travelGuide(st, { onSquare: false, inRealm: false }, false), st.id).toBeNull();
    }
  });

  it('27 DEC: the last step is the front door in the tavern, and Worlds anywhere else', () => {
    const st = guideV2Step('square')!;
    expect(isFrontDoorTarget(st.target)).toBe(true);
    expect(isLandStep(st)).toBe(false);
    expect(travelGuide(st, { onSquare: false, inRealm: false, inTavern: true }, true)).toBeNull();
    for (const inRealm of [false, true]) expect(travelGuide(st, { onSquare: false, inRealm }, true)).toEqual({ target: WORLDS_TARGET, pin: null, line: TOWN_DOOR_AWAY_LINE });
    expect(squarePointerAt(travelGuide(st, { onSquare: false, inRealm: true }, true), null)).toBeNull(); // the button itself is the target
  });

  it('28 DEC: the last step is over with a potato in hand, not at the first look; it never holds a player who cannot pay', () => {
    const o = { squareOn: true, visited: true, hasPotato: false, gems: 100, seedPrice: 6 };
    expect(townStepDone(o)).toBe(false);
    expect(townStepDone({ ...o, hasPotato: true })).toBe(true);
    expect(townStepDone({ ...o, hasPotato: true, visited: false })).toBe(false);
    expect(townStepDone({ ...o, gems: 5 })).toBe(true);
    expect(townStepDone({ ...o, visited: false, squareOn: false })).toBe(true);
    const st = guideV2Step('square')!, sq = { onSquare: true, inRealm: false };
    expect(townSeedTrip(st, false, sq)).toEqual({ target: SEED_STALL_TARGET, pin: null, line: TOWN_SEED_LINE });
    expect(townSeedTrip(st, true, sq)).toBeNull();
    expect(townSeedTrip(st, false, { onSquare: false, inRealm: false, inTavern: true })).toBeNull();
    expect(townSeedTrip(guideV2Step('pour')!, false, sq)).toBeNull();
    expect(goodsPrice('seeds', 'potato_seed')).toBeGreaterThan(0);
    expect(stallOfItem('seeds', 'potato_seed')).toBe('seed_barrow');
  });

  it('in the town park a land step names the way back to the tavern, never the garden door that is not there (tester 21 Dec)', () => {
    const g = travelGuide(guideV2Step('land_walk')!, { onSquare: false, inRealm: false, inPark: true }, true);
    expect(g).toEqual({ target: WORLDS_TARGET, pin: 'tavern', line: LAND_PARK_LINE });
    expect(squarePointerAt(g, null)).toBe('worlds');
    expect(LAND_PARK_LINE.text).not.toMatch(/garden door/i);
  });

  it('W8 + FH-B travelGuide: with the land door indoors the card names the garden door and the mark stands on it (no Worlds glow)', () => {
    const g = travelGuide(guideV2Step('land_walk')!, { onSquare: false, inRealm: false }, true);
    expect(g).toEqual({ target: LAND_DOOR_TARGET, pin: null, line: LAND_DOOR_LINE });
    // 27 Dec: every other land step says why you go out, never the same sentence again.
    const lines = ['land_walk', 'plant_turnip', 'punch', 'harvest_land'].map((id) => travelGuide(guideV2Step(id)!, { onSquare: false, inRealm: false }, true)!.line!.text);
    expect(new Set(lines).size).toBe(4);
    for (const l of lines) expect(l).toMatch(/garden door/i);
    expect(LAND_DOOR_LINE.text).toMatch(/garden door/i);
    expect(squarePointerAt(g, null)).toBeNull();
    expect(LAND_DOOR_LINE.text.split(/\s+/).length).toBeLessThanOrEqual(8);
    expect(LAND_DOOR_LINE.hint.length).toBeGreaterThan(0);
  });

  it('after the tavern loop and the land chapter a player in the tavern goes on to the wall piece (no price step: owner 13 Dec)', () => {
    const s = ['walk', 'hearth_lit', 'guest_served', 'brew_started', 'view_turned', 'land_entered', 'turnip_planted', 'block_punched', 'plant_harvested', 'brew_collected', 'tap_loaded'].reduce((st, e) => tickGuideV2(st, e).state, GUIDE_V2_NEW);
    const step = guideV2Current(s);
    expect(step?.id).toBe('decorate');
    expect(travelGuide(step, { onSquare: false, inRealm: false }, false)).toBeNull();
  });

  it('FH-B: right after the brew the guide sends a player in the tavern out through the garden door (mark on it), from the square to the tavern door', () => {
    const s = ['walk', 'hearth_lit', 'guest_served', 'brew_started', 'view_turned'].reduce((st, e) => tickGuideV2(st, e).state, GUIDE_V2_NEW);
    const step = guideV2Current(s);
    expect(step?.id).toBe('land_walk');
    expect(travelGuide(step, { onSquare: false, inRealm: false }, true)).toEqual({ target: LAND_DOOR_TARGET, pin: null, line: LAND_DOOR_LINE });
    expect(travelGuide(step, { onSquare: true, inRealm: false }, true)).toEqual({ target: SQUARE_TAVERN_DOOR_TARGET, pin: 'tavern', line: SQUARE_TRAVEL.tavern });
    expect(travelGuide(step, { onSquare: false, inRealm: true }, true)).toBeNull();
    // the land steps never name Worlds while the land door is on (the Worlds disc is still hidden then: hudReveal)
    for (const id of ['land_walk', 'plant_turnip', 'punch', 'harvest_land']) {
      const g = travelGuide(guideV2Step(id)!, { onSquare: false, inRealm: false }, true);
      expect(g?.target, id).not.toEqual(WORLDS_TARGET);
      expect(g?.line?.text, id).not.toMatch(/Worlds/);
    }
  });

  it('flag ON (F7 fixed); OWNER 3 Dec late: older saves open on the square; CR2 8 Dec: a NEW game opens in the tavern', () => {
    expect(CASTLE_SQUARE_ENABLED).toBe(true);
    expect(startsOnSquare('classic', true)).toBe(false);
    expect(startsOnSquare(null, CASTLE_SQUARE_ENABLED)).toBe(true);
    expect(startsOnSquare('bar', true)).toBe(false);
  });
});

describe('guide audit 19 Dec: the lit door mark beats the Midwinter booth', () => {
  it('a tap on the doorstep (where the guide mark stands) is the door, never the booth in front of it', () => {
    const spot = squareTavernDoorSpot();
    expect(doorstepTapWins({ x: spot.x * BUILD_CELL, y: spot.z * BUILD_CELL })).toBe(true);
    const fest = SQUARE_FESTIVALS.find((f) => f.stall)!;
    expect(fest.stall).toBeDefined();
    // The booth's own front and its counter middle stay the booth's.
    expect(doorstepTapWins(festivalStallFront(fest.stall!))).toBe(false);
    const r = festivalStallRect(fest.stall!);
    expect(doorstepTapWins({ x: r.x + r.w / 2, y: r.y + r.h / 2 })).toBe(false);
    expect(doorstepTapWins(null)).toBe(false);
  });
});
