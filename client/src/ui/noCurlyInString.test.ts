// Lint-style guard (tester 4 Dec day 3 #1): a '${...}' inside a plain '...' or "..." string prints the raw code text
// (runBar.ts Abandon dialog showed "half the ${moneyWords()}"). Template text needs backticks. Scans every client and
// shared source file with a small tokenizer (comments, strings, template nesting); regex literals are rare enough here.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const roots = ['../', '../../../shared/src/'].map((r) => fileURLToPath(new URL(r, import.meta.url)));

function walk(dir: string, out: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'node_modules') walk(p, out);
    } else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(p);
  }
  return out;
}

/** Line numbers (1-based) where a single- or double-quoted string contains '${'. */
export function curlyInQuotes(src: string): number[] {
  const hits: number[] = [];
  const stack: ('code' | 'tpl')[] = ['code'];
  const braces: number[] = [0];
  let line = 1;
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') line++;
    const mode = stack[stack.length - 1];
    if (mode === 'tpl') {
      if (c === '\\') i += 2;
      else if (c === '`') {
        stack.pop();
        i++;
      } else if (c === '$' && src[i + 1] === '{') {
        stack.push('code');
        braces.push(0);
        i += 2;
      } else i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      for (let k = i; k < stop; k++) if (src[k] === '\n') line++;
      i = stop;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      let bad = false;
      while (j < src.length && src[j] !== c && src[j] !== '\n') {
        if (src[j] === '\\') j++;
        else if (src[j] === '$' && src[j + 1] === '{') bad = true;
        j++;
      }
      if (bad) hits.push(line);
      i = j + 1;
      continue;
    }
    if (c === '`') {
      stack.push('tpl');
      i++;
      continue;
    }
    if (c === '{') braces[braces.length - 1] = (braces[braces.length - 1] ?? 0) + 1;
    if (c === '}') {
      if (braces[braces.length - 1] === 0 && stack.length > 1) {
        stack.pop();
        braces.pop();
        i++;
        continue;
      }
      braces[braces.length - 1] = (braces[braces.length - 1] ?? 0) - 1;
    }
    i++;
  }
  return hits;
}

describe('no ${...} inside plain quotes', () => {
  it('the scanner catches the runBar bug class and passes templates', () => {
    expect(curlyInQuotes("const a = 'half the ${moneyWords()} here';")).toEqual([1]);
    expect(curlyInQuotes('const a = "x ${y}";')).toEqual([1]);
    expect(curlyInQuotes("const a = `ok ${b ? 'x' : \"y\"} ${`n ${c}`}`;\n// '${comment}'\n/* '${c}' */")).toEqual([]);
  });

  it('no client or shared source file has one', () => {
    const bad: string[] = [];
    for (const root of roots) for (const f of walk(root, [])) for (const n of curlyInQuotes(readFileSync(f, 'utf8'))) bad.push(`${f}:${n}`);
    expect(bad).toEqual([]);
  });
});
