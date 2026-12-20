// Run node tools/team.mjs in the studio checkout. Each role owns its own local status file.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const roles = { manager: 'Manager', release: 'Spelregels', art: 'Vormgeving', motion: 'Animatie', ui: 'Bediening', tester: 'Speltests' };
const dir = fileURLToPath(new URL('./out/team/', import.meta.url));
const [role, state, ...words] = process.argv.slice(2);
const file = key => join(dir, key + '.json');
const clean = text => stripVTControlCharacters(text).replace(/\s+/g,' ').trim();
if (role && role !== '--once') {
  if (!Object.hasOwn(roles, role) || !['bezig','klaar','wacht','fout'].includes(state) || !words.length)
    throw Error('node tools/team.mjs <' + Object.keys(roles).join('|') + '> <bezig|klaar|wacht|fout> "taak"');
  mkdirSync(dir, {recursive:true});
  writeFileSync(file(role), JSON.stringify({state, note:clean(words.join(' ')), time:Date.now()}));
} else {
  const watch = !role && process.stdout.isTTY;
  const draw = () => {
    const screen = process.stdout.columns || 100;
    const cols = screen >= 114 ? 3 : screen >= 70 ? 2 : 1;
    const width = Math.max(12, Math.floor(screen / cols) - 5);
    const line = s => '| ' + s.slice(0,width).padEnd(width) + ' |';
    const edge = '+' + '-'.repeat(width+2) + '+';
    const cards = Object.entries(roles).map(([key,title]) => {
      let entry;
      try { entry = JSON.parse(readFileSync(file(key),'utf8')); } catch {}
      const rows = [line(title + ' / ' + (entry?.state ?? '-'))];
      const time = entry ? new Date(entry.time).toLocaleString('nl-NL') : 'Geen melding';
      rows.push(line(time));
      let note = clean(entry?.note ?? '');
      while (note.length) {
        const n = note.length <= width ? width : note.lastIndexOf(' ',width);
        const cut = n > 0 ? n : width;
        rows.push(line(note.slice(0,cut)));
        note = note.slice(cut).trim();
      }
      return rows;
    });
    const output = ['PocketBarrel | Laatste meldingen | Ctrl+C sluit dit overzicht'];
    for(let i=0;i<cards.length;i+=cols){
      const row = cards.slice(i,i+cols);
      output.push(row.map(()=>edge).join(' '));
      for(let j=0;j<Math.max(...row.map(r=>r.length));j++) output.push(row.map(r=>r[j]??line('')).join(' '));
      output.push(row.map(()=>edge).join(' '));
    }
    process.stdout.write((watch ? '\x1b[2J\x1b[H' : '') + output.join('\n') + '\n');
  };
  draw();
  if (watch) setInterval(draw, 2000);
}
