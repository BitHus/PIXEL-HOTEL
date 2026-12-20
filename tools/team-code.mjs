// Local split-screen code viewer. Role assignments describe files, not process ownership.
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emitKeypressEvents } from 'node:readline';
import { stripVTControlCharacters } from 'node:util';
import { stdout, stdin } from 'node:process';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const assignments = [
  ['manager','Manager','docs/team/STUDIO.md','client/src/ui/cookingPanel.ts','client/src/three/room/roomView.ts','client/src/three/tavern/tavernLife3d.ts','client/src/three/tavern/tavernPanels.ts','client/src/three/tavern/prepareFavourite.ts','tools/studio-check.mjs','tools/team-code.mjs','tools/team.mjs'],
  ['release','Spelregels','client/src/three/tavern/tonight.ts','client/src/three/tavern/tonight.test.ts','shared/src/placing.ts','shared/src/wallHook.test.ts','shared/src/regularRemark.ts','shared/src/regularTouchesB.test.ts','client/src/three/tavern/tapBrew.ts','client/src/three/tavern/tapBrew.test.ts','client/src/three/tavern/garland.test.ts','client/src/three/tavern/prepareFavourite.test.ts'],
  ['art','Vormgeving','client/src/three/models/chunky5.ts','client/src/three/models/chunky4.ts','client/src/three/models/bardsCorner.ts','client/src/three/models/trophies.ts','client/src/three/models/clawShelf2.ts','client/src/three/tavern/winterGarland3d.ts','client/src/three/room/roomView.ts',...['bloomsCurios','chunky','chunky2','fishersRest','keepsakes','rareFinds'].map(s=>'client/src/three/models/'+s+'.ts')],
  ['motion','Animatie','client/src/three/game/guideReward.ts','client/src/three/game/progress3d.ts','client/src/three/models/midwinter.ts','client/src/three/room/wallLift.test.ts','client/src/three/room/showcase3d.ts','client/src/three/room/plinthLift.test.ts','client/src/three/tavern/brewBubbles.ts','client/src/three/tavern/brewBubbles.test.ts'],
  ['ui','Bediening','client/src/three/game/room3d.ts','client/src/ui/menuPanel.ts','client/src/three/build/piecesList3d.ts','client/src/three/build/build3d.ts','client/src/three/game/showcasePanel3d.ts','client/src/three/game/showcasePanel3d.css','client/src/ui/tapsPanel.ts','client/src/ui/brewingPanel.ts','client/src/ui/tapBrew.css','client/src/three/tavern/regulars3d.ts','client/src/three/tavern/tonight.ts','client/src/ui/panelPress.ts'],
  ['tester','Speltests','e2e/tools/garden-play.mjs','e2e/tools/levels-play.mjs','e2e/tools/prize-play.mjs','e2e/tools/cabinet-play.mjs','e2e/tools/find-play.mjs','tools/studio-play.mjs','e2e/tools/studio-plinth.mjs','e2e/tools/dry-play.mjs','e2e/tools/tonight-play.mjs'],
];
const live = stdout.isTTY && stdin.isTTY && !process.argv.includes('--once');
const cache = new Map();
const clean = s => stripVTControlCharacters(s).replace(/[^\x20-\x7e]/g,' ');
function source(path) {
  try {
    const stat = statSync(path);
    if (cache.get(path)?.time !== stat.mtimeMs) {
      const old = cache.get(path)?.lines;
      const lines = readFileSync(path,'utf8').split(/\r?\n/).map(clean);
      const change = old ? lines.findIndex((s,i)=>s!==old[i]) : lines.findIndex(s=>/plinthRemark|lift\?|glass\(|emptyTap|requested|tapBrew|brewBubbles|async function play|function draw/.test(s));
      // Only mark edits we actually saw. A recently opened file is not a new edit.
      const fresh = new Set();
      if (old && change >= 0) {
        let end = lines.length;
        while (end > change && lines[end-1] === old[old.length-lines.length+end-1]) end--;
        for(let i=change;i<end;i++) fresh.add(i);
      }
      cache.set(path,{path, time:stat.mtimeMs, lines, change:Math.max(change,0), fresh});
    }
    return cache.get(path);
  } catch { return null; }
}
let selected = -1, index = 0, top = 0, left = 0, height = 0, files = [], last = '';
function draw() {
  const width = (stdout.columns || 144)-1;
  const cols = selected >= 0 ? 1 : width >= 123 ? 3 : 2;
  const w = Math.max(12, Math.floor(width / cols)-2);
  height = Math.max(1,Math.floor(((stdout.rows||36)-3)/(selected >= 0 ? 1 : 6/cols))-5);
  const title = selected < 0 ? 'PocketBarrel | 1-6 vergroten | lokale bestanden per taak | Q sluiten' : '0 overzicht | [ ] bestand | pijlen / PgUp / PgDn | Home / End | Q sluiten';
  const output = [title.slice(0,width)];
  const read = key => {
    try { return JSON.parse(readFileSync('tools/out/team/'+key+'.json','utf8')); } catch { return {}; }
  };
  const test = read('check');
  const clock = time => new Date(time).toTimeString().slice(0,8);
  output.push((test.time ? 'Controle '+clock(test.time)+' | '+clean(test.note) : 'Nog geen gezamenlijke test gemeld').slice(0,width));
  const cards = assignments.flatMap(([key,name,...paths],i)=>{
    if (selected>=0 && selected!==i) return [];
    const list = paths.map(p=>source(p) || source('tools/out/next/'+p.split('/').pop())).filter(Boolean);
    const update = read(key);
    const status = clean(update.state || '-');
    const focus = selected===i;
    if (focus) {
      if (selected !== files.role) {
        index = Math.max(0,list.findIndex(f=>f.time===Math.max(...list.map(v=>v.time))));
        top = Math.max(0,(list[index]?.change || 0)-2);
      }
      files = list;
      files.role = i;
    }
    const file = focus ? list[index] : list.sort((a,b)=>b.time-a.time)[0];
    const lines = file?.lines || [];
    const pos = Math.min(Math.max(0,focus ? top : (file?.change??0)-1),Math.max(0,lines.length-height));
    if (focus) top=pos;
    const edge = '+'+'-'.repeat(w)+'+';
    const box = (s,color='37')=>'|'+(live?'\x1b['+color+'m':'')+s.slice(0,w).padEnd(w)+(live?'\x1b[0m':'')+'|';
    const stamp = file ? clock(file.time) : '';
    const recent = file && Date.now()-file.time<15000 && file.fresh.size>0;
    const path = file?.path || 'Geen bestand';
    const color = ({klaar:'1;92',bezig:'1;96',wacht:'1;93',fout:'1;91'})[status] || '37';
    const rows = [edge,box(' '+(i+1)+' '+name+' / '+status+' '+(update.time?clock(update.time):''),color),
      box(' '+clean(update.note||''),'97'),
      box(' '+(recent?'NIEUW ':stamp+' ')+(focus?path:path.split('/').pop()),recent?'1;92':'33')];
    for(let n=pos;n<pos+height;n++){
      const s=lines[n];
      const marked = recent && file.fresh.has(n);
      const codeColor = marked?'30;102':s?.trim().startsWith('//')?'90':/\b(import|export|function|const|return)\b/.test(s)?'96':'37';
      rows.push(box(s===undefined?'':String(n+1).padStart(4)+' '+s.slice(focus?left:0),codeColor));
    }
    return [[...rows,edge]];
  });
  for(let n=0;n<cards.length;n+=cols)
    for(let j=0;j<cards[n].length;j++) output.push(cards.slice(n,n+cols).map(c=>c[j]).join(''));
  const frame = output.join('\n');
  if (frame!==last) stdout.write((live?'\x1b[H\x1b[J':'')+frame+(live?'':'\n'));
  last=frame;
}
if(live){
  stdout.write('\x1b[?1049h\x1b[?25l');
  process.on('exit',()=>stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l'));
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.on('keypress',(s,k)=>{
    if(s==='q'||k?.name==='escape'||(k?.ctrl&&k.name==='c')) process.exit();
    if(/^[0-6]$/.test(s)){selected=Number(s)-1;index=top=left=0;}
    else if(selected>=0){
      if((s==='['||s===']')&&files.length){index=(index+files.length+(s===']'?1:-1))%files.length;top=left=0;}
      top=Math.max(0,top+({up:-1,down:1,pageup:-height,pagedown:height,home:-top,end:1e6}[k?.name]||0));
      left=Math.max(0,left+({left:-12,right:12}[k?.name]||0));
    }
    draw();
  });
  setInterval(draw,1500);
}
draw();
