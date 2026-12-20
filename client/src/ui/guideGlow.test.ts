// GUIDE PULSE rule (owner 9 Dec, ui/guideGlow.css): the control the guide means glows ITSELF, following its own shape; no square frame,
// box-shadow box, ring or arrow is laid over it, and only one signal asks for the tap. These checks read the real CSS and sources.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('..', import.meta.url));
const read = (rel: string): string => readFileSync(join(SRC, rel), 'utf8');
const cssFiles = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith('.css'));

/** Every innermost `selector { declarations }` rule of a CSS text (comments stripped; @media / @keyframes bodies included). */
function rules(css: string): { sel: string; body: string }[] {
  const out: { sel: string; body: string }[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push({ sel: (m[1] ?? '').trim(), body: m[2] ?? '' });
  return out;
}

const MARK = /\.(g2-hl|g2-glow|guide-self)\b/;

describe('guide highlight rule', () => {
  it('a marked control is never framed: no box-shadow, border or outline ring, no ::before / ::after on it', () => {
    const bad: string[] = [];
    for (const f of cssFiles) {
      for (const r of rules(read(f))) {
        if (!MARK.test(r.sel)) continue;
        if (/::?(before|after)/.test(r.sel)) bad.push(`${f}: ${r.sel} (pseudo element)`);
        if (/(^|;|\s)(box-shadow|border(-\w+)?)\s*:/.test(r.body)) bad.push(`${f}: ${r.sel} (box-shadow / border)`);
        if (/outline\s*:(?!\s*(0|none)\b)/.test(r.body)) bad.push(`${f}: ${r.sel} (outline)`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('the breathing glow follows the shape (filter: drop-shadow), with a steady glow under reduced motion', () => {
    const css = read('ui/guideGlow.css');
    const frames = [...css.matchAll(/@keyframes (guide-breathe[\w-]*)\s*\{([\s\S]*?)\n\}/g)];
    expect(frames.length).toBeGreaterThanOrEqual(3);
    for (const [, , body] of frames) {
      expect(body).toMatch(/filter:\s*drop-shadow/);
      expect(body).not.toMatch(/box-shadow|border|outline/);
    }
    const reduced = css.slice(css.indexOf('prefers-reduced-motion'));
    expect(reduced).toMatch(/animation:\s*none/);
    expect(reduced).toMatch(/filter:\s*drop-shadow/);
  });

  it('one signal: the pointed order card has no arrow, the guide disc rim does not pulse, the pointer has no square brackets', () => {
    for (const f of cssFiles) for (const r of rules(read(f))) expect(/\.g2-point[^,{]*::?(before|after)/.test(r.sel), `${f}: ${r.sel}`).toBe(false);
    // Only the card the guide points at breathes (never a second card while the guide marks another control).
    // FIRST MINUTES 20 DEC: the everyday strip's pointed card (serve-first) breathes the same way; still only a .g2-point card.
    for (const r of rules(read('ui/ordersStrip.css'))) if (/orders-learn-glow/.test(r.body)) expect(['#ui .orders-strip.learn .orders-chip.g2-point', '#ui .orders-strip:not(.learn) .orders-chip.g2-point']).toContain(r.sel);
    const dot = rules(read('three/game/guideCard3d.css')).filter((r) => r.sel === '#ui .g2-dot');
    expect(dot.at(-1)?.body).toMatch(/animation:\s*none/);
    const pointer = read('ui/guidePointer.ts');
    expect(pointer).not.toMatch(/pk-hl/);
    expect(pointer).toMatch(/guide-self/);
    // The 3D world mark: a breathing ring or box, no bouncing cone arrow above it.
    expect(read('three/game/highlight3d.ts')).not.toMatch(/ConeGeometry/);
  });
});
