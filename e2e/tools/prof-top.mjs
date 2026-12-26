// Reads a .cpuprofile: self time and inclusive time per function, and what the tasks longer than <ms> were busy with. node e2e/tools/prof-top.mjs <file> [ms=60]
import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8')), lim = Number(process.argv[3] ?? 60) * 1000;
const by = new Map(p.nodes.map((n) => [n.id, n])), parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const name = (n) => `${n.callFrame.functionName || 'anon'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`;
const chain = new Map();
const names = (id) => { let c = chain.get(id); if (!c) { c = []; for (let q = id; q; q = parent.get(q)) c.push(name(by.get(q))); chain.set(id, c); } return c; };
const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
const self = new Map(), incl = new Map(), slow = new Map(); let total = 0, busy = 0, tasks = [], cur = [];
const idle = (id) => /^\((idle|program|root)\)/.test(names(id)[0]);
const flush = () => { const t = cur.reduce((a, [, d]) => a + d, 0); if (t > lim) { tasks.push(t); for (const [id, d] of cur) for (const k of new Set(names(id))) add(slow, k, d); } cur = []; };
p.samples.forEach((id, i) => { const d = Math.max(0, p.timeDeltas[i + 1] ?? 0); total += d; if (names(id)[0].startsWith('(idle)') || (names(id)[0].startsWith('(program)') && d > 3000)) return flush(); busy += d; cur.push([id, d]); add(self, names(id)[0], d); for (const k of new Set(names(id))) add(incl, k, d); });
flush();
const show = (t, m, n = 30) => { console.log(`\n${t}`); for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, n)) console.log(`${(v / 1000).toFixed(0).padStart(7)} ms ${((v / total) * 100).toFixed(1).padStart(5)}%  ${k}`); };
console.log('total', (total / 1000).toFixed(0), 'busy', (busy / 1000).toFixed(0), 'long tasks', tasks.length, tasks.map((t) => Math.round(t / 1000)).join(' '));
show('SELF', self, 25); show('INCLUSIVE', incl, 60); show(`IN TASKS > ${lim / 1000} ms`, slow, 45);
