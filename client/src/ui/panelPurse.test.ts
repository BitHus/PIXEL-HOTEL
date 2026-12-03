// FIXLIST O19: phone panels reach the top and cover the HUD row; money panels keep a gem purse in their header.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PURSE_SOURCE, purseText } from './panelShell.ts';
import { PURSE_PANELS } from './panels.ts';

const css = (rel: string): string => readFileSync(new URL(rel, import.meta.url), 'utf8');

describe('header purse', () => {
  it('shows the HUD number as it is, and nothing without digits', () => {
    expect(purseText('100')).toBe('100');
    expect(purseText(' 1,250 ')).toBe('1,250');
    expect(purseText('')).toBeNull();
    expect(purseText(null)).toBeNull();
    expect(purseText(undefined)).toBeNull();
  });
  it('mirrors the HUD gem pill number', () => {
    expect(PURSE_SOURCE).toContain('.hud3d-gems');
    expect(PURSE_SOURCE).toContain('.hud3d-pill-n');
  });
  it('goes on the panels where money is spent, not on reading panels', () => {
    for (const p of ['catalog', 'stall', 'workshop', 'skills', 'goldExchange'] as const) expect(PURSE_PANELS.has(p)).toBe(true);
    for (const p of ['book', 'quests', 'avatar', 'room', 'bag', 'chat'] as const) expect(PURSE_PANELS.has(p)).toBe(false);
  });
});

describe('O19 css', () => {
  const progress = css('../three/game/progress3d.css');
  const hud = css('../three/core/hud3d.css');
  it('a phone panel (not the bag, not the chat) starts 8 px under the top safe edge', () => {
    expect(progress).toMatch(/@media \(max-width: 680px\) \{\s*:root body #ui \.panel:not\(\.bag\):not\(\.ch3d-body\) \{\s*top: calc\(8px \+ env\(safe-area-inset-top\)\);/);
  });
  it('the purse only shows on a phone', () => {
    expect(progress).toMatch(/@media \(min-width: 681px\) \{\s*#ui \.panel-frame > \.panel-purse \{ display: none; \}/);
  });
  it('the top HUD row hides (visibility only) under a phone panel, not under the bag', () => {
    const block = hud.slice(hud.indexOf('FIXLIST O19'), hud.indexOf('end O19'));
    expect(block).toContain(':not(.bag):not(.ch3d-body)');
    expect(block).toContain('.hud3d-top');
    expect(block).toContain('.hud3d-info');
    expect(block).toContain('visibility: hidden');
    expect(block).not.toContain('z-index:');
  });
});
