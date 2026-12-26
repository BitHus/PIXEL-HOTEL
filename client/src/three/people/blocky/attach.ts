// DOLL D (24 Dec): the FIXED ATTACH POINTS of the doll, so clothing, held things and effects hang on the same named spots in every
// pose. A joint point sits ON its bone's hinge (it turns with that bone); the others are places on the body. All from the proportions.
import type { BoneName } from '../rig3d.ts';
import { BLOCKY, faceLines, HEAD_BOTTOM, type Proportions } from './proportions.ts';

export const ATTACH_NAMES = ['neck', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'palmL', 'palmR', 'waist', 'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR', 'back', 'chest', 'headTop', 'face'] as const;
/** GRIP 27 DEC, THE ONE HAND ANCHOR: the middle of the closed mitten, in the hand bone's space (blocky/body.ts buildHands). Everything that is held is
 *  put on it by its own grip point (held3d.ts GRIP), in every place of the game; never move a tool with an offset where it is used. */
export const PALM = [0, -0.031, 0.003] as const;
export type AttachName = (typeof ATTACH_NAMES)[number];
export interface AttachPoint {
  bone: BoneName;
  /** In the bone's own space (the figure faces +z, an arm or leg hangs along -y). */
  at: readonly [number, number, number];
}

export function attachPoints(P: Proportions = BLOCKY): Record<AttachName, AttachPoint> {
  const thigh = (P.hipY - 0.02) * 0.47;
  const foot = -(P.hipY - 0.02 - thigh);
  const joint = (bone: BoneName): AttachPoint => ({ bone, at: [0, 0, 0] });
  return {
    neck: joint('head'),
    shoulderL: joint('armL'),
    shoulderR: joint('armR'),
    elbowL: joint('foreL'),
    elbowR: joint('foreR'),
    handL: joint('handL'),
    handR: joint('handR'),
    palmL: { bone: 'handL', at: PALM },
    palmR: { bone: 'handR', at: PALM },
    waist: { bone: 'hips', at: [0, 0.02, 0] },
    hipL: joint('thighL'),
    hipR: joint('thighR'),
    kneeL: joint('shinL'),
    kneeR: joint('shinR'),
    footL: { bone: 'shinL', at: [0, foot, 0] },
    footR: { bone: 'shinR', at: [0, foot, 0] },
    back: { bone: 'chest', at: [0, P.torsoH * 0.55, (-P.torsoD / 2) * 0.94] },
    chest: { bone: 'chest', at: [0, P.torsoH * 0.55, (P.torsoD / 2) * 0.94] },
    headTop: { bone: 'head', at: [0, HEAD_BOTTOM + P.headH, 0] },
    face: { bone: 'head', at: [0, faceLines(P).eyeY, P.headD / 2] },
  };
}
