import {chromium,ARGS,open,maker} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915,q=process.argv[4]||'?e2e&stats&season=midwinter',tag=process.argv[5]||'g';
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/'+q); await page.waitForTimeout(5000);
await maker(page); 
for(let i=0;i<8;i++){await page.waitForTimeout(1500); await shot(tag+'0'+i+'-boot');}
const st=()=>page.evaluate(()=>{const e=[...document.querySelectorAll('*')].find(e=>/^draw calls/.test(e.innerText||'')&&e.children.length<10);return e?e.innerText.replace(/\n/g,' ; '):null});
console.log(W,tag,'stats',await st());
console.log('toast',await page.evaluate(()=>[...document.querySelectorAll('[class*=toast]')].map(e=>e.innerText).join('|')));
await page.waitForTimeout(4000); await shot(tag+'09-settled'); console.log(await st());
console.log('log',log); await b.close();
