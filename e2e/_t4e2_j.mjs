import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=412,H=915;
const b=await chromium.launch(ARGS);
let a=await open(b,W,H); await newGame(a.page,'?e2e');
const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); await a.ctx.close();
const t=j.state.tavern||j.state.shop||{}; console.log(Object.keys(j.state), JSON.stringify(Object.keys(t)));
const find=(o,p='')=>{ if(o&&typeof o==='object') for(const k in o){ if(/tap/i.test(k)) console.log(p+'/'+k, JSON.stringify(o[k]).slice(0,200)); if(p.split('/').length<4) find(o[k],p+'/'+k);} };
find(j.state);
await b.close();
