// DEV-ONLY page of `npm run model-shot` and `npm run anim-shot` (client/three-shots.html; never built). The tools (tools/*-shot.mjs) call window.__shots.
import { scaleSheet } from './scaleSheet.ts';
import { reviewOld, reviewSheet } from './reviewSheet.ts';
import { modelBuild, modelFrame, modelOld, modelSheet, modelTrace } from './modelShot.ts';

// Loaded when asked for: an old tree (--old) may lack what these need, and still shows its models.
const anim = () => import('./animShot.ts');
const animSheet = async (...a: Parameters<Awaited<ReturnType<typeof anim>>['animSheet']>) => (await anim()).animSheet(...a);
const animFilm = async (...a: Parameters<Awaited<ReturnType<typeof anim>>['animFilm']>) => (await anim()).animFilm(...a);
const grip = () => import('./gripSheet.ts');
const gripSheet = async (...a: Parameters<Awaited<ReturnType<typeof grip>>['gripSheet']>) => (await grip()).gripSheet(...a);
const swingSheet = async (...a: Parameters<Awaited<ReturnType<typeof grip>>['swingSheet']>) => (await grip()).swingSheet(...a);

const doll = () => import('./dollSheet.ts');
const dollShot = async (...a: Parameters<Awaited<ReturnType<typeof doll>>['dollShot']>) => (await doll()).dollShot(...a);
const dollCost = async (...a: Parameters<Awaited<ReturnType<typeof doll>>['dollCost']>) => (await doll()).dollCost(...a);

const dropShot = async (...a: Parameters<typeof import('./dropSheet.ts')['dropShot']>) => (await import('./dropSheet.ts')).dropShot(...a);
const bugFilm = async (...a: Parameters<Awaited<typeof import('./bugFilm.ts')>['bugFilm']>) => (await import('./bugFilm.ts')).bugFilm(...a);

Object.assign(globalThis, { __shots: { modelBuild, modelTrace, modelFrame, modelOld, modelSheet, animSheet, animFilm, gripSheet, swingSheet, scaleSheet, reviewOld, reviewSheet, dollShot, dollCost, dropShot, bugFilm } });
