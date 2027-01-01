import { C, type Ramp } from './charmGeo.ts';

/** Flotsam in the bag and in the angler's hands uses the same keepsake models and colours. */
export const CATCH_KEEPSAKES: Readonly<Record<string, readonly [string, Ramp]>> = {
  old_boot: ['ks_boot', { d: C.walnut, m: C.oak, l: C.sand, a: C.green }],
  driftwood: ['ks_driftwood', { d: C.walnut, m: C.tan, l: C.cream, a: C.green }],
  shell: ['ks_shell', { d: C.clay, m: C.peach, l: C.cream, a: C.rose }],
  glass_bottle: ['ks_bottle', { d: C.forest, m: C.green, l: C.lime, a: C.cream }],
  pearl: ['ks_pearl', { d: C.plum, m: C.orchid, l: C.rose, a: C.white }],
  sunken_crown: ['ks_crown', { d: C.clay, m: C.amber, l: C.butter, a: C.green }],
  cork_float: ['ks_cork_float', { d: C.oak, m: C.sand, l: C.cream, a: C.red }],
  rusty_key: ['ks_rusty_key', { d: C.walnut, m: C.rust, l: C.clay, a: C.orange }],
  message_bottle: ['ks_message_bottle', { d: C.forest, m: C.green, l: C.lime, a: C.cream }],
  seaglass_heart: ['ks_seaglass_heart', { d: C.sky, m: C.cyan, l: C.white, a: C.lime }],
};
