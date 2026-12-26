// grip-sheet (dev only, `npm run grip-sheet`): one held thing in the hand of the REAL doll, close by, from four sides (rows: front, the arm's side,
// back, the free side) and in every state it is seen in (columns): standing, two steps of the walk, and the use (wind-up and hit). Camera pitch of the game.
import { ACTION_MS, CAST_POSE_MS, type Gesture } from '../people/pose3d.ts';
import { guestLook, HOTEL_WALK_SPEED } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { lookOf, ramp4, type HeldId } from '../people/look3d.ts';
import { isSword, lowTrial, STRIKE_TOOLS } from '../people/held3d.ts';
import { strikeTiming } from '../people/strike.ts';
import { Sheet, SPOT, tile, type LightId } from './shotKit.ts';

const DT = 1 / 60;
/** 'pickaxe_steel' is the hand's 'pickaxe' in the steel shape, as in the game (Character.setToolShapes). */
const baseOf = (id: HeldId): HeldId => (/^(pickaxe|axe|shovel|rod)_(?!lite)/.exec(id)?.[1] as HeldId | undefined) ?? (id.startsWith('fight_sword') ? 'sword' : id);

/** The states of a thing, as [name, the gesture, its time in ms, the moments shown in ms]. */
function useOf(id: HeldId): readonly [Gesture, number, readonly number[]] | null {
  const base = baseOf(id);
  if (STRIKE_TOOLS.includes(base)) {
    const s = strikeTiming(ACTION_MS.chop);
    return ['chop', ACTION_MS.chop, [s.windup, s.hitMs]];
  }
  if (isSword(base)) return ['slash1', ACTION_MS.slash1, [45, 130]];
  if (base === 'rod') return ['cast', CAST_POSE_MS, [300, 500]];
  if (id === 'hammer') return ['hammer', ACTION_MS.hammer, [strikeTiming(ACTION_MS.hammer).windup, strikeTiming(ACTION_MS.hammer).hitMs]];
  if (id === 'mug') return ['toast', 1600, [400, 700]];
  if (id === 'ladle') return ['stir', 1400, [200, 500]];
  if (id === 'knitting') return ['knit', 2000, [300, 700]];
  return null;
}

/** `hand` = a clothing piece worn in the LEFT hand instead (the wardrobe's hand slot). */
export function gripSheet(ids: readonly string[], light: LightId, size = 170): string {
  const yaws = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const cols = 8;
  const high = 26 + yaws.length * size;
  const sheet = new Sheet(cols * size, ids.length * high);
  ids.forEach((title, n) => {
    const y0 = n * high;
    sheet.text(title, 6, y0 + 18, '#fff6e0', 16);
    // 'low:axe' = the trial rest (held3d.ts lowTrial)
    const name = title.replace(/^low:/, '');
    lowTrial.clear();
    if (name !== title) for (const k of ['sword', 'pickaxe', 'axe']) lowTrial.add(k);
    const worn = name.startsWith('worn:') ? name.slice(5) : null;
    const id = (worn ? 'mug' : name) as HeldId;
    // a fair skin and a dark coat: the fist stays apart from leather, wood and iron
    const look = { ...lookOf(guestLook(3)), skin: ramp4('skin'), topColor: ramp4('forest'), ...(worn ? { hand: worn } : {}) };
    delete look.held;
    delete look.hat;
    const base = baseOf(id);
    const use = worn ? null : useOf(id);
    let col = 0;
    const shot = (label: string, play: (c: Character, run: (s: number) => void) => void): void => {
      const c = new Character(look, { x: SPOT.x * 32, y: SPOT.z * 32 }, HOTEL_WALK_SPEED, 1);
      if (!worn) {
        if (base !== id) c.setToolShapes({ [base]: id });
        c.hold(base);
      }
      let t = 11.3;
      const run = (s: number): void => { for (let i = 0; i < Math.round(s / DT); i++) c.update(DT, (t += DT)); };
      run(1);
      play(c, run);
      c.root.position.set(SPOT.x, 0, SPOT.z);
      c.root.updateMatrixWorld(true);
      yaws.forEach((yaw, r) => sheet.put(tile(c.root, { yaw, pitch: ISO_PITCH, centre: SPOT.clone().setY(0.78), half: 1.02 }, size, size, { light, supersample: 2 }), col * size, y0 + 26 + r * size, r === 0 ? label : `${r * 90}`));
      col++;
      c.dispose();
    };
    const walk = (c: Character): void => c.walk([c.pos, { x: c.pos.x, y: c.pos.y + 1e5 }]);
    shot('stand', () => {});
    for (const [i, more] of [0.5, 0.68].entries()) shot(`walk ${i + 1}`, (c, run) => { walk(c); run(more); });
    for (const i of [0, 1]) {
      if (use) shot(`${use[0]} ${use[2][i]} ms`, (c, run) => { c.gesture(use[0], use[1]); run(use[2][i]! / 1000); });
      else shot(`walk ${i + 3}`, (c, run) => { walk(c); run(0.8 + i * 0.1); });
    }
    shot('punch', (c, run) => run((c.strike(ACTION_MS.punch, { tool: null }) + 5) / 1000));
    shot('wave', (c, run) => { c.gesture('wave'); run(0.6); });
    shot('sit', (c, run) => { c.sit(c.pos, 0, 0.45); run(1.5); });
  });
  lowTrial.clear();
  return sheet.url();
}
