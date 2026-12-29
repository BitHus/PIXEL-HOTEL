// At bundling: puts the loose news files of the branches (docs/news/<branch>.md) on top of docs/NEWS.md, newest file name last, and
// removes them. So no two branches ever edit the same line. Run by merge-into-bundle.sh. Usage: node tools/news-bundle.mjs [docs folder]
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const docs = process.argv[2] ?? 'docs';
const dir = `${docs}/news`;
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort() : [];
const lines = files.flatMap((f) => readFileSync(`${dir}/${f}`, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => (l.startsWith('- ') ? l : `- ${l}`)));
if (lines.length) {
  const old = readFileSync(`${docs}/NEWS.md`, 'utf8');
  const nl = old.includes('\r\n') ? '\r\n' : '\n';
  writeFileSync(`${docs}/NEWS.md`, lines.map((l) => l + nl).join('') + old);
  if (!lines.every((l) => readFileSync(`${docs}/NEWS.md`, 'utf8').includes(l))) throw new Error('NEWS.md misses a line; the loose files stay');
}
for (const f of files) rmSync(`${dir}/${f}`);
console.log(`NEWS: ${lines.length} lines from ${files.length} files`);
