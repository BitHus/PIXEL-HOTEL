import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { coveredEdges } from './sheetShade.ts';

const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = read('./accountSheets.css');
const rule = (selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

describe('coveredEdges', () => {
  it('nothing is covered while the whole screen is free', () => {
    expect(coveredEdges(780, { offsetTop: 0, height: 780 })).toEqual({ top: 0, bottom: 0 });
  });
  it('the keyboard covers the bottom; an iOS page pan covers the top too', () => {
    expect(coveredEdges(780, { offsetTop: 0, height: 480 })).toEqual({ top: 0, bottom: 300 });
    expect(coveredEdges(780, { offsetTop: 100, height: 480 })).toEqual({ top: 100, bottom: 200 });
  });
  it('a dim that shrank with the page has nothing covered', () => {
    expect(coveredEdges(480, { offsetTop: 0, height: 480.4 })).toEqual({ top: 0, bottom: 0 });
  });
});

// Owner, 29 Dec: "I agree" of the house rules stood below a phone's screen. woodwork.css (#ui .confirm-panel 'overflow: visible', for the beam)
// beats any scrolling set on the sheet itself, so the sheet's text scrolls in its own .sheet-body and the buttons stay outside it.
describe('account sheets on a small phone', () => {
  it('the text part scrolls and may shrink; the sheet never counts on its own scrolling', () => {
    expect(rule('.account-sheet .sheet-body')).toMatch(/overflow-y: auto/);
    expect(rule('.account-sheet .sheet-body')).toMatch(/min-height: 0/);
    expect(rule('.account-sheet.confirm-panel')).toMatch(/max-height: 100%/);
    expect(rule('.account-sheet.confirm-panel')).not.toMatch(/overflow/);
  });
  it.each(['./houseRulesCard.ts', './deleteAccountSheet.ts', './resetAccountSheet.ts', './accountUpgradeSheet.ts', './saveConflictDialog.ts', '../three/online/publicNameCard3d.ts'])('%s has a scrolling text part and the shared dim', (f) => {
    const src = read(f);
    expect(src).toContain("'sheet-body'");
    expect(src).toMatch(/sheetShade\(\w+, /);
    expect(src).not.toMatch(/body\.append\([^;]*\bbuttons\b/);
  });
});
