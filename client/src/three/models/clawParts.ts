// Claw redesign (artist 9 Dec, owner "I don't think the claw machine is nice"): the parts the cabinet in the room (chunky5 claw) and
// the close-up panel (tavern/claw3d.ts) share, so both show ONE claw: a brass hub with a little red lamp under a gear cap, and three
// JOINTED prongs (an upper arm on a shoulder pivot, a knuckle ball, a lower finger on its own pivot, a hooked tip). Look only, no rules.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { brass, glow, iron, type C } from './common.ts';
import { rb, sph } from './chunky.ts';
import { dot } from './chunky2.ts';

const gloss = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.18, metal: 0.05 });

export interface ClawHead {
  group: THREE.Group;
  /** 1 = wide open, 0 = closed (the fingers curl in as the arms close). */
  setOpen(o: number): void;
}

/** One claw head with its hub at y 0 (the prongs hang below to about -0.27). `metal` = the arm colour. */
export function clawHead(metal: C = iron('silver')): ClawHead {
  const g = new THREE.Group();
  const shoulders: THREE.Group[] = [];
  const fingers: THREE.Group[] = [];
  // Hub: a brass drum, a toothed cap (a gear) and a red lamp dome on top of the cable hook.
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.08, 14), brass());
  hub.position.y = 0.01;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.035, 10), gloss('crimson'));
  cap.position.y = 0.068;
  g.add(hub, cap);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.022), brass());
    tooth.position.set(Math.cos(a) * 0.098, 0.01, Math.sin(a) * 0.098);
    tooth.rotation.y = -a;
    g.add(tooth);
  }
  sph(g, 0.03, glow('red', 1.2), 0, 0.1, 0);
  for (let i = 0; i < 3; i++) {
    const yaw = new THREE.Group();
    yaw.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const shoulder = new THREE.Group();
    shoulder.position.set(0.07, -0.025, 0);
    dot(shoulder, 0.022, brass(), 0, 0, 0);
    // Upper arm (down and out), the knuckle, then the finger on its own pivot.
    rb(shoulder, 0.03, 0.13, 0.034, metal, 0.0, -0.13, 0, 0.012);
    const finger = new THREE.Group();
    finger.position.set(0, -0.13, 0);
    dot(finger, 0.024, brass(), 0, 0, 0);
    rb(finger, 0.026, 0.11, 0.03, metal, 0, -0.11, 0, 0.011);
    const tip = rb(finger, 0.055, 0.024, 0.032, metal, -0.018, -0.118, 0, 0.01);
    tip.rotation.z = 0.35;
    shoulder.add(finger);
    yaw.add(shoulder);
    g.add(yaw);
    shoulders.push(shoulder);
    fingers.push(finger);
  }
  const setOpen = (o: number): void => {
    const k = Math.max(0, Math.min(1, o));
    for (const s of shoulders) s.rotation.z = 0.12 + 0.55 * k;
    for (const f of fingers) f.rotation.z = -0.55 + 0.25 * k;
  };
  setOpen(0.6);
  return { group: g, setOpen };
}

/** Bright filler balls for a plump pile (decor only: never a prize). Colours cycle through this list. */
export const PILE_COLORS: readonly PaletteName[] = ['rose', 'sky', 'butter', 'lime', 'orchid', 'cyan', 'orange', 'white'];

/** A soft, glossy ball material for the pile (shared per colour). */
export const pileMat = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.3, metal: 0.02 });
