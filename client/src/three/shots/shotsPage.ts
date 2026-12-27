// DEV-ONLY page of `npm run model-shot` and `npm run anim-shot` (client/three-shots.html; never built). The tools (tools/*-shot.mjs) call window.__shots.
import { animFilm, animSheet } from './animShot.ts';
import { gripSheet } from './gripSheet.ts';
import { scaleSheet } from './scaleSheet.ts';
import { modelBuild, modelFrame, modelOld, modelSheet, modelTrace } from './modelShot.ts';

Object.assign(globalThis, { __shots: { modelBuild, modelTrace, modelFrame, modelOld, modelSheet, animSheet, animFilm, gripSheet, scaleSheet } });
