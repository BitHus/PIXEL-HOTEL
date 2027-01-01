// READABLE 01 JAN: pictures and words in panels stay big and bright enough to read.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('readable panels', () => {
  it('shows Workshop pictures big, on paper, in their own colours', () => {
    const w = css('./woodwork.css');
    expect(w).toMatch(/\.catalog-row:not\(\.smelt-row\) > \.slot \{\s*width: 64px;\s*height: 64px;\s*background: var\(--paper\)/);
    expect(w).toMatch(/> \.slot \.slot-icon \{[^}]*filter: none/);
    expect(css('./ui.css')).not.toMatch(/^\.workshop-panel \.catalog-row\.missing \.(slot-icon|catalog-sub)/m);
  });
  it('does not fade a too-expensive or owned shop card below reading strength', () => {
    const rule = css('./ui.css').match(/\.shop-card\.owned \.shop-card-name \{\s*opacity: ([\d.]+)/);
    expect(Number(rule?.[1])).toBeGreaterThanOrEqual(0.9);
    expect(css('../three/game/shop3d.css')).toMatch(/\.shop-card\.poor \.shop-card-icon \{ filter: saturate\(0\.\d+\) brightness\(1\.\d+\)/);
  });
  it('draws unfound book things as a lighter shape than black', () => {
    expect(css('./bookSilhouette.css')).toMatch(/brightness\(0\) invert\(0\.\d+\)/);
  });
  it('gives the Midwinter stall pictures room', () => {
    expect(css('../three/game/midwinter3d.css')).toMatch(/\.mw-goal-pick img \{[^}]*width: 48px;\s*height: 48px/);
  });
});
